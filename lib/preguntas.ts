// Las cuatro preguntas que se le hacen a cada prueba, con su respuesta en texto.

import { fechaEfectiva } from './calificacion.ts';
import { ETIQUETA_VINCULADO } from './etiquetas.ts';
import { TIPOS_VINCULO } from './tipos.ts';
import type { Asunto, Prueba } from './tipos.ts';
import { calcularVentana, enVentana, fechaEnTexto } from './ventana.ts';

export interface Respuesta {
  pregunta: string;
  respuesta: string;
  fundamento: string;
  /** si | no | duda: para el color del indicador. */
  estado: 'si' | 'no' | 'duda';
}

export function cuatroPreguntas(p: Prueba, asunto: Asunto): Respuesta[] {
  const ventana = calcularVentana(asunto.fechaSolicitud);
  const nombres = (ids: string[]) =>
    ids.map((id) => asunto.productos.find((x) => x.id === id)?.nombre ?? id).join(', ');

  // 1. Ventana
  let r1: Pick<Respuesta, 'respuesta' | 'estado'>;
  if (p.tipo === 'fe_hechos') {
    const hechos = (p.hechos ?? []).filter((h) => h.fecha);
    const dentro = hechos.filter((h) => enVentana(h.fecha as string, ventana)).length;
    r1 = hechos.length === 0
      ? { respuesta: 'Falta capturar la fecha de cada hecho que contiene.', estado: 'duda' }
      : { respuesta: `${dentro} de ${hechos.length} hechos fechados caen dentro de la ventana.`, estado: dentro > 0 ? 'si' : 'no' };
  } else {
    const fecha = fechaEfectiva(p);
    if (!fecha) r1 = { respuesta: 'No tiene fecha.', estado: 'duda' };
    else if (enVentana(fecha, ventana)) r1 = { respuesta: `Sí: ${fechaEnTexto(fecha)}${p.fechaComprobable ? '' : ' (fecha no comprobable)'}.`, estado: p.fechaComprobable ? 'si' : 'duda' };
    else if (TIPOS_VINCULO.includes(p.tipo)) r1 = { respuesta: `${fechaEnTexto(fecha)}. Está fuera de la ventana, pero como prueba de vínculo sigue sirviendo.`, estado: 'si' };
    else r1 = { respuesta: `No: ${fechaEnTexto(fecha)}. Fuera de periodo, el IMPI no la valora.`, estado: 'no' };
  }

  // 2. Producto
  const ids = p.tipo === 'fe_hechos'
    ? [...new Set((p.hechos ?? []).flatMap((h) => h.productoIds))]
    : TIPOS_VINCULO.includes(p.tipo)
      ? p.vinculo?.productoIds === 'todos' ? asunto.productos.map((x) => x.id) : p.vinculo?.productoIds ?? []
      : p.productoIds;
  const r2: Pick<Respuesta, 'respuesta' | 'estado'> = ids.length > 0
    ? { respuesta: `${TIPOS_VINCULO.includes(p.tipo) ? 'Ampara: ' : ''}${nombres(ids)}.`, estado: 'si' }
    : { respuesta: 'A ninguno del registro.', estado: 'no' };

  // 3. Marca
  let r3: Pick<Respuesta, 'respuesta' | 'estado'>;
  switch (p.marca) {
    case 'como_registrada': r3 = { respuesta: 'Sí, aparece como fue registrada.', estado: 'si' }; break;
    case 'diferencia_por_decidir': r3 = { respuesta: `Diferencia por decidir.${p.diferenciaMarca ? ` ${p.diferenciaMarca}` : ''}`, estado: 'duda' }; break;
    case 'modificada_no_altera': r3 = { respuesta: 'Con modificaciones que no alteran su carácter distintivo.', estado: 'si' }; break;
    case 'modificada_altera': r3 = { respuesta: 'Con modificaciones que sí alteran su carácter distintivo.', estado: 'no' }; break;
    case 'no_consta_xml': r3 = p.marcaEnImpresa
      ? { respuesta: 'No consta en el XML, pero se confirmó que aparece en la representación impresa.', estado: 'si' }
      : { respuesta: 'No consta en el XML. Confirme que aparece en la factura impresa.', estado: 'duda' }; break;
    case 'no_aparece': r3 = { respuesta: 'No aparece en ningún lado.', estado: 'no' }; break;
    default: r3 = { respuesta: 'Sin determinar.', estado: 'duda' };
  }

  // 4. Quién
  let r4: Pick<Respuesta, 'respuesta' | 'estado'>;
  if (p.usuario.tipo === 'titular') r4 = { respuesta: 'El titular.', estado: 'si' };
  else if (p.usuario.tipo === 'vinculado') {
    const v = asunto.vinculados.find((x) => x.id === p.usuario.vinculadoId);
    r4 = { respuesta: v ? `${v.nombre} (${ETIQUETA_VINCULADO[v.tipo]}).` : 'Un usuario vinculado.', estado: 'duda' };
  } else {
    r4 = { respuesta: `Un tercero${p.usuario.nombre ? `: ${p.usuario.nombre}` : ''}${p.sinVinculo ? ', sin vínculo con el titular' : ', con relación por acreditar'}.`, estado: p.sinVinculo ? 'no' : 'duda' };
  }

  return [
    { pregunta: '¿Su fecha cae dentro de la ventana?', fundamento: 'Artículos 235 y 260, fracción II, LFPPI', ...r1 },
    { pregunta: '¿A qué producto o servicio del registro corresponde?', fundamento: 'Artículo 235 LFPPI', ...r2 },
    { pregunta: '¿La marca aparece como fue registrada?', fundamento: 'Artículo 233 LFPPI', ...r3 },
    { pregunta: '¿Quién la usó?', fundamento: 'Artículo 235 LFPPI', ...r4 },
  ];
}
