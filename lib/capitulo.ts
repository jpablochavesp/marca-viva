// Borrador del capítulo de pruebas. Texto determinista, sin IA, armado con las fichas.
// Redacción de escrito jurídico mexicano y sin guiones largos.

import { fechaEfectiva, pruebasDeVinculoDe, vinculoCubre } from './calificacion.ts';
import type { Cobertura } from './cobertura.ts';
import { NOTA_CRITERIOS, citaCriterio } from './criterios.ts';
import { ETIQUETA_VINCULADO } from './etiquetas.ts';
import { TIPOS_FACTURA, TIPOS_VINCULO } from './tipos.ts';
import type { Asunto, Prueba, TipoPrueba } from './tipos.ts';
import { enVentana, fechaEnTexto, reglamentoAplicable } from './ventana.ts';

export interface Capitulo {
  titulo: string;
  introduccion: string;
  /** Cada elemento es una prueba ofrecida, ya numerada. */
  pruebas: { numero: number; id: string; texto: string; grupo: number }[];
  /** Títulos de los grupos, en el orden en que se ofrecen. */
  grupos: string[];
  cierre: string;
  /** Pendientes para el abogado. No forman parte del escrito. */
  notas: string[];
}

export const GRUPOS = ['DOCUMENTALES PRIVADAS', 'DOCUMENTALES PÚBLICAS', 'INSPECCIÓN A SITIOS DE INTERNET'];
const ROMANOS = ['I', 'II', 'III'];
const PUBLICAS: TipoPrueba[] = ['constancia_fiscal', 'fe_hechos', 'acta_constitutiva'];
const INSPECCIONES: TipoPrueba[] = ['inspeccion_ocular', 'publicacion_web'];

/** 0: documental privada. 1: documental pública. 2: inspección a sitio de internet. */
export function grupoDe(p: Prueba): number {
  if (INSPECCIONES.includes(p.tipo)) return 2;
  return PUBLICAS.includes(p.tipo) ? 1 : 0;
}

function lista(elementos: string[]): string {
  if (elementos.length <= 1) return elementos.join('');
  return `${elementos.slice(0, -1).join(', ')} y ${elementos[elementos.length - 1]}`;
}

function sinPuntoFinal(texto: string): string {
  return texto.trim().replace(/[.\s]+$/, '');
}

export function generarCapitulo(asunto: Asunto, pruebas: Prueba[], cobertura: Cobertura): Capitulo {
  const { ventana, calificaciones } = cobertura;
  const reglamento = reglamentoAplicable(asunto.fechaSolicitud, asunto.config.fechaVigorReglamento, asunto.config.fechaVigorReglamentoConfirmada);
  const marca = asunto.denominacion.trim() || 'de mérito';
  const nombreProducto = (id: string) => (asunto.productos.find((x) => x.id === id)?.nombre ?? id).toLowerCase();
  const productos = (ids: string[]) => lista(ids.map(nombreProducto));

  // Sirven las que no quedaron descartadas. Orden: facturas, otros documentos y al final las de vínculo.
  const utiles = pruebas.filter((p) => calificaciones[p.id] && calificaciones[p.id].fuerza !== 'no_sirve');
  // Dentro de cada grupo: facturas, otros documentos y al final las pruebas de vínculo.
  const orden = (p: Prueba) => (TIPOS_FACTURA.includes(p.tipo) ? 0 : TIPOS_VINCULO.includes(p.tipo) ? 2 : 1);
  const ordenadas = [...utiles].sort(
    (a, b) => grupoDe(a) - grupoDe(b) || orden(a) - orden(b) || (fechaEfectiva(a) ?? '9999').localeCompare(fechaEfectiva(b) ?? '9999'),
  );
  const numero = new Map(ordenadas.map((p, i) => [p.id, i + 1]));
  const notas: string[] = [];
  const satPendiente: number[] = [];

  const quien = (p: Prueba): string => {
    if (p.usuario.tipo === 'titular') return 'la persona titular del registro';
    const v = asunto.vinculados.find((x) => x.id === p.usuario.vinculadoId);
    const nombre = v?.nombre || p.usuario.nombre || 'un tercero';
    return v ? `${nombre}, ${ETIQUETA_VINCULADO[v.tipo]} de la persona titular del registro` : nombre;
  };

  const textoDe = (p: Prueba): string => {
    const c = calificaciones[p.id];
    const n = numero.get(p.id);
    const fecha = fechaEfectiva(p);

    if (TIPOS_FACTURA.includes(p.tipo)) {
      const k = p.cfdi;
      const identificacion = k
        ? `el comprobante fiscal digital por internet con serie y folio ${[k.serie, k.folio].filter(Boolean).join('-') || 'sin número'}${k.timbre ? `, folio fiscal ${k.timbre.uuid}` : ''}, emitido el ${fechaEnTexto(k.fecha)} por ${k.emisor.nombre || k.emisor.rfc} a favor de ${k.receptor.nombre || k.receptor.rfc}${p.impresa ? ', que se exhibe con su representación impresa' : ''}`
        : `la factura que se describe como: ${sinPuntoFinal(p.descripcion)}${fecha ? `, de fecha ${fechaEnTexto(fecha)}` : ''}`;
      let texto = `LA DOCUMENTAL PRIVADA, consistente en ${identificacion}. Con esta prueba se acredita el uso de la marca ${marca} en ${productos(p.productoIds)}${fecha ? `, el ${fechaEnTexto(fecha)}` : ''}, por parte de ${quien(p)}.`;
      if (p.usuario.tipo !== 'titular') {
        const cubiertos = p.productoIds.filter((id) => !c.productosPorAcreditar.includes(id));
        const vinculos = pruebasDeVinculoDe(p, asunto, pruebas).filter((v) => numero.has(v.id) && cubiertos.some((id) => vinculoCubre(v, p, id)));
        if (vinculos.length > 0) {
          texto += ` El vínculo de quien emite el comprobante con la persona titular del registro se acredita con la prueba marcada con el número ${lista(vinculos.map((v) => String(numero.get(v.id))))} de este capítulo.`;
        }
        if (c.productosPorAcreditar.length > 0) {
          notas.push(`Prueba ${n}: falta acreditar el vínculo de quien emite la factura con la persona titular respecto de ${productos(c.productosPorAcreditar)}.`);
        }
      }
      if (p.marca === 'no_consta_xml' && !p.marcaEnImpresa) notas.push(`Prueba ${n}: la marca no consta en el XML. Confirme que aparece en la factura impresa antes de ofrecerla.`);
      if (p.timbrado !== false && !p.satVerificado && n) satPendiente.push(n);
      return texto;
    }

    if (TIPOS_VINCULO.includes(p.tipo)) {
      const v = asunto.vinculados.find((x) => x.id === (p.vinculo?.vinculadoId ?? p.usuario.vinculadoId));
      const amparados = p.vinculo ? (p.vinculo.productoIds === 'todos' ? asunto.productos.map((x) => x.id) : p.vinculo.productoIds) : [];
      const que = p.tipo === 'contrato_licencia' ? 'el contrato de licencia de uso de marca' : p.tipo === 'contrato_distribucion' ? 'el contrato de distribución' : 'el instrumento que contiene el acta constitutiva';
      const vigencia = p.vinculo?.vigenciaInicio
        ? `, vigente a partir del ${fechaEnTexto(p.vinculo.vigenciaInicio)}${p.vinculo.vigenciaFin ? ` y hasta el ${fechaEnTexto(p.vinculo.vigenciaFin)}` : ''}`
        : '';
      if (!v) notas.push(`Prueba ${n}: falta indicar a quién vincula con la persona titular.`);
      if (p.tipo === 'acta_constitutiva') {
        return `LA DOCUMENTAL PÚBLICA, consistente en el instrumento que contiene el acta constitutiva de la persona titular del registro${fecha ? `, de fecha ${fechaEnTexto(fecha)}` : ''}. Con esta prueba se acredita que ${v ? v.nombre : 'quien usa la marca'} es socio de la persona titular del registro, vínculo con el que se relaciona el uso de la marca ${marca}${amparados.length > 0 ? ` en ${productos(amparados)}` : ''}.`;
      }
      return `LA DOCUMENTAL PRIVADA, consistente en ${que}${fecha ? ` de fecha ${fechaEnTexto(fecha)}` : ''}${v ? `, celebrado con ${v.nombre}` : ''}${vigencia}. Con esta prueba se acredita el vínculo entre ${v ? v.nombre : 'quien usa la marca'} y la persona titular del registro${amparados.length > 0 ? `, respecto de ${productos(amparados)}` : ''}, y que el uso de la marca ${marca} que aquélla realiza se efectúa con el consentimiento y bajo el control de ésta.`;
    }

    if (p.tipo === 'fe_hechos') {
      const hechos = (p.hechos ?? []).filter((h) => h.fecha && enVentana(h.fecha, ventana) && h.productoIds.length > 0);
      const detalle = hechos.map((h) => `${sinPuntoFinal(h.descripcion) || 'hecho'} (${fechaEnTexto(h.fecha as string)}, ${productos(h.productoIds)})`);
      return `LA DOCUMENTAL PÚBLICA, consistente en la fe de hechos notarial que se describe como: ${sinPuntoFinal(p.descripcion)}. Con esta prueba se acredita el uso de la marca ${marca} respecto de los hechos siguientes: ${detalle.join('; ')}.`;
    }

    if (INSPECCIONES.includes(p.tipo)) {
      const puntos = (p.inspeccion?.puntos ?? []).map((x) => x.trim()).filter(Boolean);
      if (!p.inspeccion?.url) notas.push(`Prueba ${n}: falta la URL exacta de la inspección.`);
      if (puntos.length === 0) notas.push(`Prueba ${n}: faltan los puntos a inspeccionar.`);
      notas.push(`Prueba ${n}: compruebe que la URL abre directo la ficha del establecimiento y que cada punto ofrecido existe. El IMPI toma la fecha en que desahoga la inspección.`);
      if (p.marca === 'diferencia_por_decidir') notas.push(`Prueba ${n}: hay una diferencia entre el signo usado y el registrado por decidir.`);
      return `LA INSPECCIÓN, que se solicita a esa autoridad practicar en el sitio de internet que se localiza en la liga ${p.inspeccion?.url || '[liga pendiente]'}${puntos.length > 0 ? `, a fin de que constate los puntos siguientes: ${puntos.map((x, i) => `${i + 1}) ${sinPuntoFinal(x)}`).join('; ')}` : ''}. Con esta prueba se corrobora el uso de la marca ${marca} en ${productos(p.productoIds)}${fecha ? `, conforme a la fecha visible del ${fechaEnTexto(fecha)}` : ''}, por parte de ${quien(p)}, y se relaciona con las demás pruebas ofrecidas respecto de los mismos productos.`;
    }

    // Indicios: publicaciones, fotografías, publicidad, catálogos y documentos de terceros.
    const verbo = c.acredita.includes('Actividad del negocio en la fecha del documento')
      ? `se acredita la actividad del negocio que opera bajo la marca ${marca}${fecha ? ` el ${fechaEnTexto(fecha)}` : ''}, lo que corrobora su uso en ${productos(p.productoIds)}`
      : `se corrobora el uso de la marca ${marca} en ${productos(p.productoIds)}${fecha && p.fechaComprobable ? `, el ${fechaEnTexto(fecha)}` : ''}`;
    if (!fecha) notas.push(`Prueba ${n}: no tiene fecha. Conviene fecharla, certificarla o incluirla en una fe de hechos.`);
    if ((p.tipo === 'fotografia' || p.tipo === 'publicidad') && !p.certificada) notas.push(`Prueba ${n}: es copia simple. Se sugiere certificarla o incluirla en una fe de hechos.`);
    if ((p.tipo === 'catalogo' || p.tipo === 'publicidad') && !p.distribucionAcreditada) notas.push(`Prueba ${n}: falta prueba de que se distribuyó.`);
    if (p.marca === 'diferencia_por_decidir') notas.push(`Prueba ${n}: hay una diferencia entre el signo usado y el registrado por decidir.`);
    const url = p.inspeccion?.url ? `, visible en la dirección electrónica ${p.inspeccion.url}` : '';
    if (p.tipo === 'recibo_servicios' || p.tipo === 'otro') notas.push(`Prueba ${n}: se ofrece como documental privada. Verifique si la emite una autoridad; en ese caso es documental pública.`);
    return `LA DOCUMENTAL ${grupoDe(p) === 1 ? 'PÚBLICA' : 'PRIVADA'}, consistente en ${sinPuntoFinal(p.descripcion).replace(/^./, (x) => x.toLowerCase())}${url}. Con esta prueba ${verbo}, por parte de ${quien(p)}, y se relaciona con las demás pruebas ofrecidas respecto de los mismos productos.`;
  };

  // Una razón social que termina en punto no debe dejar dos puntos seguidos.
  const numeradas = ordenadas.map((p) => ({ numero: numero.get(p.id) as number, id: p.id, grupo: grupoDe(p), texto: textoDe(p).replace(/\.{2,}/g, '.') }));
  notas.unshift('Agregar el fundamento procesal de cada prueba; verificar el ordenamiento adjetivo aplicable.');

  if (satPendiente.length > 0) {
    notas.push(`Verificación ante el SAT pendiente en ${satPendiente.length} facturas (pruebas ${lista(satPendiente.map(String))}).`);
  }
  for (const f of cobertura.filas) {
    if (f.nivel === 'rojo') notas.push(`No se ofrece ninguna prueba ${f.soloSinFecha ? 'con fecha ' : ''}respecto de ${nombreProducto(f.productoId)}: riesgo de caducidad parcial (artículo 235 de la LFPPI).`);
  }
  if (!asunto.config.fechaVigorReglamentoConfirmada) notas.push(`${reglamento.nota} De esa fecha depende que se cite el ${reglamento.articulo}.`);
  const apoyos = [...new Set(utiles.flatMap((p) => calificaciones[p.id].apoyos))];
  if (apoyos.length > 0) notas.push(`Criterios de apoyo que podrían citarse, como orientadores: ${apoyos.map(citaCriterio).join('; ')}. ${NOTA_CRITERIOS}`);

  return {
    titulo: 'CAPÍTULO DE PRUEBAS',
    introduccion: `Con fundamento en los artículos 233, 235 y 260, fracción II, de la Ley Federal de Protección a la Propiedad Industrial, y en el ${reglamento.articulo} del ${reglamento.ordenamiento}, se ofrecen las pruebas siguientes para acreditar el uso de la marca ${marca}, registrada en la clase ${asunto.clase}, dentro de los tres años consecutivos inmediatos anteriores a la presentación de la solicitud de declaración administrativa de caducidad, esto es, del ${fechaEnTexto(ventana.inicio)} al ${fechaEnTexto(ventana.fin)}.`,
    pruebas: numeradas,
    grupos: GRUPOS,
    cierre: 'Las pruebas ofrecidas se relacionan entre sí y con el uso de la marca en los productos y en las fechas que en cada una se indican.',
    notas,
  };
}

/** Texto plano del escrito, sin las notas para el abogado. */
export function capituloEnTexto(c: Capitulo): string {
  const lineas = [c.titulo, '', c.introduccion, ''];
  for (const { indice, titulo, pruebas } of gruposConPruebas(c)) {
    lineas.push(`${ROMANOS[indice]}. ${titulo}`, '');
    for (const p of pruebas) lineas.push(`${p.numero}. ${p.texto}`, '');
  }
  lineas.push(c.cierre);
  return lineas.join('\n');
}

/** Los grupos que sí tienen pruebas, con su número romano corrido y su título. */
export function gruposConPruebas(c: Capitulo): { indice: number; titulo: string; pruebas: Capitulo['pruebas'] }[] {
  return c.grupos
    .map((titulo, g) => ({ titulo, pruebas: c.pruebas.filter((p) => p.grupo === g) }))
    .filter((x) => x.pruebas.length > 0)
    .map((x, indice) => ({ indice, ...x }));
}

export function romano(indice: number): string {
  return ROMANOS[indice] ?? String(indice + 1);
}
