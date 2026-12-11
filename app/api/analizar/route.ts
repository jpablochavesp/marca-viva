// Única parte de la aplicación que usa IA. Recibe un archivo (imagen o PDF) o una lista de
// conceptos de factura, y devuelve una propuesta que el abogado revisa y puede corregir.
// La llave vive solo en el servidor (variable de entorno OPENROUTER_API_KEY). Nada se guarda.

export const maxDuration = 60;

const MODELO = process.env.OPENROUTER_MODEL || 'anthropic/claude-haiku-5.5';
const LIMITE_ARCHIVO = 4_000_000; // caracteres del data URL, unos 3 MB de archivo
const LIMITE_SOLICITUD = 6_000_000; // caracteres de toda la solicitud
const SOLICITUDES_POR_MINUTO = 20;

// Límite simple por dirección IP. Vive en la memoria de cada instancia del servidor, así que es
// un freno contra el abuso casual, no una garantía: el tope real es el límite de gasto de la llave.
const visitas = new Map<string, number[]>();
function excedeLimite(ip: string): boolean {
  const ahora = Date.now();
  const recientes = (visitas.get(ip) ?? []).filter((t) => ahora - t < 60_000);
  if (recientes.length >= SOLICITUDES_POR_MINUTO) {
    visitas.set(ip, recientes);
    return true;
  }
  recientes.push(ahora);
  visitas.set(ip, recientes);
  if (visitas.size > 5000) visitas.clear();
  return false;
}
const TIPOS = [
  'factura_pdf', 'listado_facturas', 'contrato_licencia', 'contrato_distribucion', 'acta_constitutiva',
  'constancia_fiscal', 'recibo_servicios', 'publicidad', 'catalogo', 'fotografia', 'publicacion_web',
  'inspeccion_ocular', 'fe_hechos', 'documento_tercero', 'otro',
];

interface AsuntoMini {
  denominacion: string;
  tipoMarca: string;
  clase: string;
  productos: { id: string; nombre: string }[];
  titular: string;
  vinculados: string[];
}

function textoONulo(descripcion: string) {
  return { type: ['string', 'null'], description: descripcion };
}

const ESQUEMA_ARCHIVO = {
  type: 'object',
  additionalProperties: false,
  required: [
    'tipo', 'descripcion', 'marca', 'explicacionMarca', 'productoIds', 'fecha', 'fechaComprobable',
    'explicacionFecha', 'emisor', 'rfcEmisor', 'uuid', 'folio', 'url',
  ],
  properties: {
    tipo: { type: 'string', enum: TIPOS },
    descripcion: { type: 'string', description: 'Qué se ve en el documento, en una oración breve.' },
    marca: { type: 'string', enum: ['como_registrada', 'modificada', 'no_aparece', 'sin_determinar'] },
    explicacionMarca: { type: 'string', description: 'Dónde aparece la marca y si coincide con el signo registrado. Máximo dos oraciones.' },
    productoIds: { type: 'array', items: { type: 'string' }, description: 'Identificadores de los productos del registro que el documento muestra. Vacío si ninguno.' },
    fecha: textoONulo('Fecha visible del hecho, en formato AAAA-MM-DD. null si no hay fecha visible.'),
    fechaComprobable: { type: 'boolean', description: 'true solo si la fecha consta en el propio documento.' },
    explicacionFecha: { type: 'string', description: 'Una oración.' },
    emisor: textoONulo('Nombre de quien emite el documento o usa la marca, si consta.'),
    rfcEmisor: textoONulo('RFC del emisor, si consta.'),
    uuid: textoONulo('Folio fiscal (UUID) si es una factura.'),
    folio: textoONulo('Serie y folio si es una factura, por ejemplo VAR-0011.'),
    url: textoONulo('URL visible, si es una captura de página web o red social.'),
  },
};

const ESQUEMA_CONCEPTOS = {
  type: 'object',
  additionalProperties: false,
  required: ['relaciones'],
  properties: {
    relaciones: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['indice', 'mencionaMarca', 'productoId'],
        properties: {
          indice: { type: 'integer' },
          mencionaMarca: { type: 'boolean' },
          productoId: textoONulo('Identificador del producto del registro, o null si no corresponde a ninguno.'),
        },
      },
    },
  },
};

function contexto(a: AsuntoMini): string {
  return [
    `Marca registrada: "${a.denominacion}" (${a.tipoMarca}), clase ${a.clase}.`,
    `Productos o servicios del registro (id: nombre): ${a.productos.map((p) => `${p.id}: ${p.nombre}`).join('; ')}.`,
    `Titular: ${a.titular}.`,
    a.vinculados.length ? `Usuarios vinculados al titular: ${a.vinculados.join('; ')}.` : '',
  ].filter(Boolean).join('\n');
}

const INSTRUCCIONES_ARCHIVO = `Eres asistente de un abogado mexicano de propiedad intelectual que reúne pruebas de uso de una marca.
Describe únicamente lo que consta en el documento. No inventes datos ni supongas fechas.
- "marca": como_registrada si la marca aparece igual que en el registro; modificada si adviertes cualquier diferencia frente al signo registrado (describe la diferencia en explicacionMarca; no opines si altera el carácter distintivo, eso lo decide el abogado); no_aparece si no se ve; sin_determinar si no puedes saberlo.
- "productoIds": solo identificadores de la lista. La relación es estricta: si el producto no está en la lista, deja el arreglo vacío.
- "fecha": solo si es visible en el documento. Una fecha de captura o de publicación visible cuenta. Si no hay, null y fechaComprobable false.
- No valores la prueba ni predigas el resultado. Responde en español.`;

const INSTRUCCIONES_CONCEPTOS = `Eres asistente de un abogado mexicano de propiedad intelectual.
Para cada concepto de factura indica si su texto menciona la marca y a qué producto del registro corresponde.
La relación es estricta: si el concepto no corresponde claramente a un producto de la lista, productoId es null. No inventes.`;

async function llamar(contenido: unknown[], instrucciones: string, nombre: string, esquema: object): Promise<unknown> {
  try {
    return await llamarUnaVez(contenido, instrucciones, nombre, esquema);
  } catch (e) {
    // Una respuesta cortada o mal formada se reintenta una sola vez.
    if (e instanceof SyntaxError) return llamarUnaVez(contenido, instrucciones, nombre, esquema);
    throw e;
  }
}

async function llamarUnaVez(contenido: unknown[], instrucciones: string, nombre: string, esquema: object): Promise<unknown> {
  const llave = process.env.OPENROUTER_API_KEY;
  if (!llave) throw new Error('Falta configurar OPENROUTER_API_KEY en el servidor.');
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${llave}`, 'Content-Type': 'application/json', 'X-Title': 'Marca Viva' },
    body: JSON.stringify({
      model: MODELO,
      max_tokens: 3000,
      temperature: 0,
      messages: [
        { role: 'system', content: instrucciones },
        { role: 'user', content: contenido },
      ],
      response_format: { type: 'json_schema', json_schema: { name: nombre, strict: true, schema: esquema } },
    }),
  });
  const cuerpo = await r.json().catch(() => null);
  if (!r.ok) {
    const detalle = cuerpo?.error?.message ? String(cuerpo.error.message).slice(0, 200) : `código ${r.status}`;
    if (/balance|credits/i.test(detalle)) {
      throw new Error('La lectura de PDF con IA está desactivada: la cuenta de OpenRouter no tiene el saldo mínimo que exige (0.50 USD). Capture la ficha a mano; si es la factura impresa de un CFDI, marque en su ficha la casilla "La marca aparece en la representación impresa".');
    }
    throw new Error(`El servicio de IA respondió con error: ${detalle}`);
  }
  const texto: unknown = cuerpo?.choices?.[0]?.message?.content;
  if (typeof texto !== 'string') throw new Error('El servicio de IA no devolvió una respuesta.');
  const limpio = texto.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  return JSON.parse(limpio);
}

export async function POST(request: Request) {
  try {
    const ip = (request.headers.get('x-forwarded-for') ?? 'desconocida').split(',')[0].trim();
    if (excedeLimite(ip)) {
      return Response.json({ error: 'Demasiadas solicitudes en un minuto. Espere un momento y vuelva a intentarlo.' }, { status: 429 });
    }
    const crudo = await request.text();
    if (crudo.length > LIMITE_SOLICITUD) {
      return Response.json({ error: 'La solicitud es demasiado grande (máximo 3 MB por archivo).' }, { status: 413 });
    }
    const datos = JSON.parse(crudo);
    const asunto = datos?.asunto as AsuntoMini | undefined;
    if (!asunto || !Array.isArray(asunto.productos)) {
      return Response.json({ error: 'Solicitud incompleta.' }, { status: 400 });
    }

    if (datos.modo === 'conceptos') {
      const conceptos: unknown = datos.conceptos;
      if (!Array.isArray(conceptos) || conceptos.length === 0 || conceptos.length > 60) {
        return Response.json({ error: 'Lista de conceptos inválida.' }, { status: 400 });
      }
      const lista = conceptos.map((c, i) => `${i}: ${String(c).slice(0, 300)}`).join('\n');
      const resultado = await llamar(
        [{ type: 'text', text: `${contexto(asunto)}\n\nConceptos (índice: texto):\n${lista}` }],
        INSTRUCCIONES_CONCEPTOS,
        'relacion_conceptos',
        ESQUEMA_CONCEPTOS,
      );
      return Response.json({ resultado, modelo: MODELO });
    }

    const archivo = datos.archivo as { nombre?: string; dataUrl?: string } | undefined;
    const dataUrl = archivo?.dataUrl ?? '';
    const esImagen = /^data:image\/(png|jpeg|webp|gif);base64,/.test(dataUrl);
    const esPdf = /^data:application\/pdf;base64,/.test(dataUrl);
    if (!esImagen && !esPdf) return Response.json({ error: 'Solo se analizan imágenes y PDF.' }, { status: 400 });
    if (dataUrl.length > LIMITE_ARCHIVO) return Response.json({ error: 'El archivo es demasiado grande para analizarlo (máximo 3 MB).' }, { status: 413 });

    const contenido: unknown[] = [{ type: 'text', text: `${contexto(asunto)}\n\nArchivo a analizar: ${String(archivo?.nombre ?? '').slice(0, 120)}` }];
    const signo: unknown = datos.signo;
    if (typeof signo === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(signo) && signo.length < 1_500_000) {
      contenido.push({ type: 'text', text: 'Primera imagen: el signo tal como fue registrado. Úsalo solo para comparar.' });
      contenido.push({ type: 'image_url', image_url: { url: signo } });
      contenido.push({ type: 'text', text: 'Siguiente: el documento a analizar.' });
    }
    contenido.push(
      esImagen
        ? { type: 'image_url', image_url: { url: dataUrl } }
        : { type: 'file', file: { filename: String(archivo?.nombre ?? 'documento.pdf').slice(0, 120), file_data: dataUrl } },
    );

    const resultado = await llamar(contenido, INSTRUCCIONES_ARCHIVO, 'analisis_prueba', ESQUEMA_ARCHIVO);
    return Response.json({ resultado, modelo: MODELO });
  } catch (e) {
    const mensaje = e instanceof SyntaxError ? 'La IA devolvió una respuesta incompleta. Vuelva a intentarlo.' : e instanceof Error ? e.message : 'Error desconocido.';
    return Response.json({ error: mensaje }, { status: 502 });
  }
}
