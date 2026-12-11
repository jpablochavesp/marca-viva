// Cliente de la ruta /api/analizar. La IA propone; el abogado revisa y corrige.

import { normalizar } from './cfdi.ts';
import type { Asunto, Prueba, TipoPrueba, Usuario } from './tipos.ts';
import { esFechaValida } from './ventana.ts';

export interface AnalisisArchivo {
  tipo: TipoPrueba;
  descripcion: string;
  marca: 'como_registrada' | 'modificada' | 'no_aparece' | 'sin_determinar';
  explicacionMarca: string;
  productoIds: string[];
  fecha: string | null;
  fechaComprobable: boolean;
  explicacionFecha: string;
  emisor: string | null;
  rfcEmisor: string | null;
  uuid: string | null;
  folio: string | null;
  url: string | null;
}

export interface RelacionIA {
  indice: number;
  mencionaMarca: boolean;
  productoId: string | null;
}

function asuntoMini(asunto: Asunto) {
  return {
    denominacion: asunto.denominacion,
    tipoMarca: asunto.tipoMarca,
    clase: asunto.clase,
    productos: asunto.productos.map((p) => ({ id: p.id, nombre: p.nombre })),
    titular: asunto.titular.nombre,
    vinculados: asunto.vinculados.map((v) => v.nombre),
  };
}

async function pedir<T>(cuerpo: object): Promise<T> {
  const r = await fetch('/api/analizar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
  const datos = await r.json().catch(() => null);
  if (!r.ok || !datos?.resultado) throw new Error(datos?.error ?? 'No se pudo consultar a la IA.');
  return datos.resultado as T;
}

function leerComoDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result));
    lector.onerror = () => rechazar(new Error('No se pudo leer el archivo.'));
    lector.readAsDataURL(blob);
  });
}

/** Reduce la imagen a un máximo de 1600 px y la convierte a JPEG para enviarla ligera. */
async function imagenLigera(fuente: Blob | string): Promise<string> {
  const url = typeof fuente === 'string' ? fuente : URL.createObjectURL(fuente);
  try {
    const img = new Image();
    await new Promise<void>((ok, mal) => {
      img.onload = () => ok();
      img.onerror = () => mal(new Error('No se pudo abrir la imagen.'));
      img.src = url;
    });
    const ancho = img.naturalWidth || 800;
    const alto = img.naturalHeight || 500;
    const escala = Math.min(1, 1600 / Math.max(ancho, alto));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(ancho * escala);
    lienzo.height = Math.round(alto * escala);
    const ctx = lienzo.getContext('2d');
    if (!ctx) throw new Error('No se pudo preparar la imagen.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return lienzo.toDataURL('image/jpeg', 0.85);
  } finally {
    if (typeof fuente !== 'string') URL.revokeObjectURL(url);
  }
}

async function huella(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function esAnalizable(archivo: File): boolean {
  return archivo.type.startsWith('image/') || archivo.type === 'application/pdf' || /\.pdf$/i.test(archivo.name);
}

export async function analizarArchivo(archivo: File, asunto: Asunto): Promise<AnalisisArchivo> {
  const esPdf = archivo.type === 'application/pdf' || /\.pdf$/i.test(archivo.name);
  const dataUrl = esPdf ? await leerComoDataUrl(archivo) : await imagenLigera(archivo);
  let signo: string | undefined;
  if (asunto.signo) {
    try {
      signo = await imagenLigera(asunto.signo);
    } catch {
      signo = undefined;
    }
  }
  // Estabilidad: el signo de referencia se envía siempre que el asunto lo tiene, la temperatura
  // es 0 en el servidor y el resultado se recuerda por huella del archivo y del asunto, de modo
  // que la misma imagen da el mismo resultado en este navegador.
  const cuerpo = { modo: 'archivo', asunto: asuntoMini(asunto), signo, archivo: { nombre: archivo.name, dataUrl } };
  const clave = `marca-viva:ia:${await huella(JSON.stringify({ ...cuerpo, archivo: dataUrl }))}`;
  let r: AnalisisArchivo | null = null;
  try {
    r = JSON.parse(window.localStorage.getItem(clave) ?? 'null') as AnalisisArchivo | null;
  } catch {
    r = null;
  }
  if (!r) {
    r = await pedir<AnalisisArchivo>(cuerpo);
    try {
      window.localStorage.setItem(clave, JSON.stringify(r));
    } catch {
      // Sin espacio: se analiza de nuevo la próxima vez.
    }
  }
  const validos = new Set(asunto.productos.map((p) => p.id));
  return {
    ...r,
    productoIds: (r.productoIds ?? []).filter((id) => validos.has(id)),
    fecha: r.fecha && esFechaValida(r.fecha) ? r.fecha : null,
  };
}

export async function relacionarConceptosConIA(conceptos: string[], asunto: Asunto): Promise<RelacionIA[]> {
  const r = await pedir<{ relaciones: RelacionIA[] }>({ modo: 'conceptos', asunto: asuntoMini(asunto), conceptos });
  const validos = new Set(asunto.productos.map((p) => p.id));
  return (r.relaciones ?? []).map((x) => ({ ...x, productoId: x.productoId && validos.has(x.productoId) ? x.productoId : null }));
}

function usuarioSegun(a: AnalisisArchivo, asunto: Asunto): Usuario {
  const rfc = (a.rfcEmisor ?? '').toUpperCase();
  const nombre = normalizar(a.emisor ?? '');
  const es = (otroRfc: string | undefined, otroNombre: string) =>
    (rfc !== '' && !!otroRfc && otroRfc.toUpperCase() === rfc) || (nombre !== '' && normalizar(otroNombre) === nombre);
  if (!rfc && !nombre) return { tipo: 'titular' };
  if (es(asunto.titular.rfc, asunto.titular.nombre)) return { tipo: 'titular' };
  const v = asunto.vinculados.find((x) => es(x.rfc, x.nombre));
  if (v) return { tipo: 'vinculado', vinculadoId: v.id };
  // Solo una factura identifica con certeza a un emisor distinto. En lo demás (cuentas de redes
  // sociales, rótulos) se deja al titular y el abogado lo corrige si no es así.
  if (a.tipo !== 'factura_pdf') return { tipo: 'titular' };
  return { tipo: 'tercero', nombre: a.emisor ?? undefined, rfc: rfc || undefined };
}

/** Vuelca la propuesta de la IA en la ficha. Todo queda editable. */
export function aplicarAnalisis(p: Prueba, a: AnalisisArchivo, asunto: Asunto): Prueba {
  const esInspeccion = a.tipo === 'publicacion_web' || a.tipo === 'inspeccion_ocular';
  return {
    ...p,
    tipo: a.tipo,
    descripcion: a.descripcion || p.descripcion,
    fecha: a.fecha,
    fechaComprobable: a.fecha !== null && a.fechaComprobable,
    productoIds: a.productoIds,
    // La IA no baja la calificación: una diferencia queda por decidir.
    marca: a.marca === 'modificada' ? 'diferencia_por_decidir' : a.marca,
    diferenciaMarca: a.marca === 'modificada' ? a.explicacionMarca : undefined,
    usuario: usuarioSegun(a, asunto),
    timbrado: a.tipo === 'factura_pdf' ? !!a.uuid : p.timbrado,
    inspeccion: esInspeccion ? { url: a.url ?? '', puntos: p.inspeccion?.puntos ?? [], fechaCaptura: a.fecha } : p.inspeccion,
    analisisIA: [a.explicacionMarca, a.explicacionFecha].filter(Boolean).join(' '),
  };
}

/** Busca el CFDI ya cargado al que corresponde una factura impresa, por UUID o por serie y folio. */
export function cfdiCorrespondiente(a: AnalisisArchivo, pruebas: Prueba[]): Prueba | undefined {
  const uuid = (a.uuid ?? '').toUpperCase().trim();
  const folio = normalizar(a.folio ?? '').replace(/\s+/g, '');
  return pruebas.find((p) => {
    if (!p.cfdi) return false;
    if (uuid && p.cfdi.timbre?.uuid === uuid) return true;
    const propio = normalizar(`${p.cfdi.serie}${p.cfdi.folio}`).replace(/\s+/g, '');
    return folio !== '' && propio !== '' && folio === propio;
  });
}
