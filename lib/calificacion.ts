// Calificación de fuerza de cada prueba. Reglas deterministas, sin IA.
// La fuerza es criterio profesional del abogado y se toma de la configuración del asunto.

import { TIPOS_FACTURA, TIPOS_VINCULO } from './tipos.ts';
import type { Asunto, Calificacion, FechaIso, Fuerza, Prueba } from './tipos.ts';
import { calcularVentana, enVentana } from './ventana.ts';
import type { Ventana } from './ventana.ts';

export const ETIQUETA_FUERA_DE_PERIODO = 'Fuera de periodo, el IMPI no la valora.';
export const AVISO_DIFERENCIA = 'Diferencia por decidir entre el signo usado y el registrado. La calificación no baja hasta que usted decida (artículo 233 de la LFPPI).';
export const AVISO_MARCA_NO_CONSTA = 'La marca no consta en el XML; confirma que aparece en la factura impresa.';

const ORDEN: Fuerza[] = ['no_sirve', 'debil', 'media', 'fuerte'];

function masDebil(a: Fuerza, b: Fuerza): Fuerza {
  return ORDEN.indexOf(a) <= ORDEN.indexOf(b) ? a : b;
}

function masFuerte(a: Fuerza, b: Fuerza): Fuerza {
  return ORDEN.indexOf(a) >= ORDEN.indexOf(b) ? a : b;
}

/** Baja la fuerza general y la de cada producto hasta el límite indicado. */
function limitar(c: Calificacion, limite: Fuerza): void {
  c.fuerza = masDebil(c.fuerza, limite);
  if (c.fuerzaPorProducto) {
    for (const id of Object.keys(c.fuerzaPorProducto)) {
      c.fuerzaPorProducto[id] = masDebil(c.fuerzaPorProducto[id], limite);
    }
  }
}

/** Fuerza de la prueba respecto de un producto concreto. */
export function fuerzaPara(c: Calificacion, productoId: string): Fuerza {
  return c.fuerzaPorProducto?.[productoId] ?? c.fuerza;
}

function nueva(): Calificacion {
  return {
    fuerza: 'no_sirve',
    productosPorAcreditar: [],
    valor: 'ninguno',
    fueraDePeriodo: false,
    vinculoPorAcreditar: false,
    acredita: [],
    razones: [],
    advertencias: [],
    sugerencias: [],
    apoyos: [],
  };
}

/** Fecha del hecho que la prueba acredita. En la inspección es la fecha de captura visible. */
export function fechaEfectiva(p: Prueba): FechaIso | null {
  return p.fecha ?? p.inspeccion?.fechaCaptura ?? null;
}

function rfcDelUsuario(p: Prueba, asunto: Asunto): string {
  if (p.usuario.rfc) return p.usuario.rfc.toUpperCase();
  const v = asunto.vinculados.find((x) => x.id === p.usuario.vinculadoId);
  return v?.rfc ? v.rfc.toUpperCase() : '';
}

/** Pruebas de vínculo (contratos, acta constitutiva) que se refieren a quien emitió la factura. */
export function pruebasDeVinculoDe(p: Prueba, asunto: Asunto, todas: Prueba[]): Prueba[] {
  const rfc = rfcDelUsuario(p, asunto);
  return todas.filter((q) => {
    if (!TIPOS_VINCULO.includes(q.tipo) || !q.vinculo) return false;
    const mismoId = !!p.usuario.vinculadoId && q.vinculo.vinculadoId === p.usuario.vinculadoId;
    const mismoRfc = rfc !== '' && !!q.vinculo.rfc && q.vinculo.rfc.toUpperCase() === rfc;
    return mismoId || mismoRfc;
  });
}

/**
 * El contrato se evalúa por concepto de la factura: cubre un producto si su vigencia
 * incluye la fecha de la factura y ampara ese producto.
 */
export function vinculoCubre(vinculo: Prueba, factura: Prueba, productoId: string): boolean {
  const datos = vinculo.vinculo;
  const fecha = factura.fecha;
  if (!datos || !fecha) return false;
  const inicio = datos.vigenciaInicio ?? vinculo.fecha;
  if (!inicio || fecha < inicio) return false;
  if (datos.vigenciaFin && fecha > datos.vigenciaFin) return false;
  return datos.productoIds === 'todos' || datos.productoIds.includes(productoId);
}

function calificarVinculo(p: Prueba, ventana: Ventana): Calificacion {
  const c = nueva();
  c.fuerza = 'no_aplica';
  c.valor = 'vinculo';
  c.acredita.push('Vínculo entre el usuario de la marca y el titular');
  c.razones.push('No acredita uso por sí solo: acredita el vínculo del tercero con el titular.');
  if (p.tipo === 'acta_constitutiva') {
    c.apoyos.push('2013094');
  } else {
    c.razones.push('No hace falta que la licencia esté inscrita ante el IMPI: basta que el uso esté controlado por el titular.');
    c.apoyos.push('2007757', '2005205');
  }
  if (p.fecha && p.fecha < ventana.inicio) {
    c.razones.push('Es anterior a la ventana: vale como indicio del vínculo y sigue sirviendo.');
  }
  if (!p.vinculo) {
    c.advertencias.push('Falta capturar a quién vincula, su vigencia y los productos que ampara.');
  }
  return c;
}

function calificarFeDeHechos(p: Prueba, asunto: Asunto, ventana: Ventana): Calificacion {
  const c = nueva();
  const hechos = p.hechos ?? [];
  c.razones.push('La fe de hechos es un contenedor: cuenta la fecha de cada hecho que contiene, no la fecha del instrumento.');
  if (hechos.length === 0) {
    c.fuerza = 'debil';
    c.valor = 'indicio';
    c.advertencias.push('Falta capturar la fecha de cada hecho que contiene.');
    return c;
  }
  const sinFecha = hechos.filter((h) => !h.fecha);
  const dentro = hechos.filter((h) => h.fecha && enVentana(h.fecha, ventana));
  const fuera = hechos.filter((h) => h.fecha && !enVentana(h.fecha, ventana));
  if (fuera.length > 0) {
    c.advertencias.push(`${fuera.length} de sus hechos están fuera de periodo; el IMPI no los valora.`);
  }
  if (sinFecha.length > 0) {
    c.advertencias.push(`${sinFecha.length} de sus hechos no tienen fecha capturada.`);
  }
  if (dentro.length === 0 && sinFecha.length === 0) {
    c.fueraDePeriodo = true;
    c.razones.push(ETIQUETA_FUERA_DE_PERIODO);
    return c;
  }
  const conProducto = dentro.some((h) => h.productoIds.length > 0);
  if (dentro.length > 0 && !conProducto) {
    c.razones.push('Ninguno de sus hechos corresponde a un producto o servicio del registro.');
    c.apoyos.push('2011077');
    return c;
  }
  c.valor = 'indicio';
  c.fuerza = dentro.length > 0 ? asunto.config.fuerza.indicioConFecha : asunto.config.fuerza.indicioSinFecha;
  c.acredita.push('Uso de la marca en un producto', 'Fecha del uso');
  c.razones.push(`${dentro.length} de sus hechos tienen fecha dentro de la ventana.`);
  return c;
}

function calificarFactura(p: Prueba, asunto: Asunto, todas: Prueba[], c: Calificacion): Calificacion {
  const reglas = asunto.config.fuerza;
  c.valor = 'principal';
  c.acredita.push('Uso de la marca en un producto', 'Fecha del uso', 'Quién la usó');

  if (!p.fecha) {
    c.fuerza = reglas.indicioSinFecha;
    c.razones.push('La factura no tiene fecha capturada, así que no puede ubicarse en la ventana.');
    return c;
  }

  if (p.usuario.tipo === 'titular') {
    c.fuerza = reglas.cfdiTitular;
    c.razones.push('Factura emitida por el titular dentro de la ventana, por un producto del registro.');
    c.apoyos.push('2004397', '2015428');
  } else if (p.sinVinculo) {
    c.fuerza = reglas.facturaTerceroSinVinculo;
    c.razones.push('Factura emitida por un tercero y se marcó que no hay vínculo con el titular.');
  } else {
    const vinculos = pruebasDeVinculoDe(p, asunto, todas);
    c.apoyos.push('2008332', '2007757', '2005205');
    const nombre = (id: string) => asunto.productos.find((x) => x.id === id)?.nombre ?? id;
    const cubiertos: string[] = [];
    c.fuerzaPorProducto = {};
    c.fuerza = 'no_sirve';
    for (const id of p.productoIds) {
      const cubierto = vinculos.some((v) => vinculoCubre(v, p, id));
      const fuerza = cubierto ? reglas.facturaTerceroConVinculo : reglas.facturaTercero;
      c.fuerzaPorProducto[id] = fuerza;
      c.fuerza = masFuerte(c.fuerza, fuerza);
      if (cubierto) cubiertos.push(id);
      else c.productosPorAcreditar.push(id);
    }
    if (cubiertos.length > 0) {
      c.razones.push(`Factura emitida por un tercero cuyo vínculo con el titular está acreditado respecto de: ${cubiertos.map(nombre).join(', ')}. La vigencia y los productos del contrato cubren esos conceptos.`);
    }
    if (c.productosPorAcreditar.length > 0) {
      c.vinculoPorAcreditar = true;
      const lista = c.productosPorAcreditar.map(nombre).join(', ');
      if (vinculos.length > 0) {
        c.razones.push(`Vínculo por acreditar respecto de: ${lista}. Hay prueba de vínculo, pero su vigencia o sus productos no cubren esos conceptos.`);
      } else {
        c.razones.push(`Factura emitida por un tercero. No se descarta, pero falta la prueba que la vincula con el titular respecto de: ${lista}.`);
      }
      c.sugerencias.push('¿Existe contrato de licencia o de distribución, o el emisor es socio del titular? Agréguelo como prueba de vínculo.');
    }
  }

  if (p.timbrado === false) {
    limitar(c, reglas.facturaSinTimbre);
    c.razones.push('No tiene timbre fiscal digital.');
  } else if (!p.satVerificado) {
    c.advertencias.push('Verificación ante el SAT pendiente.');
  }

  const tipo = p.cfdi?.tipoDeComprobante;
  if (tipo && tipo !== 'I') {
    c.advertencias.push(`El comprobante es de tipo "${tipo}", no de ingreso. Revise si acredita una operación de venta.`);
  }
  return c;
}

function calificarIndicio(p: Prueba, asunto: Asunto, c: Calificacion): Calificacion {
  const reglas = asunto.config.fuerza;
  const fecha = fechaEfectiva(p);
  c.valor = 'indicio';
  c.razones.push('Es un indicio: corrobora, pero no acredita el uso por sí solo.');

  if (fecha && p.fechaComprobable) {
    c.fuerza = reglas.indicioConFecha;
    c.razones.push('Tiene fecha comprobable dentro de la ventana.');
    c.acredita.push('Uso de la marca en un producto', 'Fecha del uso');
  } else {
    c.fuerza = reglas.indicioSinFecha;
    c.razones.push('No tiene fecha comprobable, así que no acredita uso dentro de la ventana.');
    c.acredita.push('Uso de la marca en un producto');
  }

  switch (p.tipo) {
    case 'catalogo':
    case 'publicidad':
      if (!p.distribucionAcreditada) {
        c.fuerza = masDebil(c.fuerza, 'debil');
        c.razones.push('No hay prueba de que se haya distribuido.');
        c.sugerencias.push('Agregue prueba, aunque sea indiciaria, de su distribución (órdenes de impresión, facturas de la imprenta, constancias de entrega).');
        c.apoyos.push('166360');
      }
      break;
    case 'documento_tercero':
    case 'recibo_servicios':
    case 'constancia_fiscal':
    case 'listado_facturas':
      c.acredita.length = 0;
      c.acredita.push('Actividad del negocio en la fecha del documento');
      break;
    default:
      break;
  }

  if ((p.tipo === 'fotografia' || p.tipo === 'publicidad') && !p.certificada) {
    c.advertencias.push('Copia simple: carece de certificación de lugar, tiempo y circunstancias.');
    c.sugerencias.push('Certifíquela o inclúyala en una fe de hechos.');
    c.apoyos.push('172557');
  }
  if (p.tipo === 'fotografia' && !(fecha && p.fechaComprobable)) {
    c.apoyos.push('171665');
  }

  if (p.tipo === 'inspeccion_ocular' || p.tipo === 'publicacion_web') {
    c.razones.push('Corrobora el rótulo, la ubicación y el servicio cuando el producto ya tiene facturas en la ventana.');
    c.advertencias.push('El IMPI toma la fecha en que desahoga la inspección y puede no analizar las fechas de captura.');
    c.advertencias.push('Compruebe que la URL abre directo la ficha del establecimiento y que cada punto ofrecido existe: si no aparece, no se desahoga.');
    c.apoyos.push('171665');
    if (!p.inspeccion || !p.inspeccion.url) c.advertencias.push('Falta registrar la URL exacta.');
    if (!p.inspeccion || p.inspeccion.puntos.length === 0) c.advertencias.push('Falta registrar los puntos a inspeccionar.');
    if (!fecha) c.advertencias.push('Falta registrar la fecha de captura visible.');
  }
  return c;
}

/**
 * Califica una prueba. Recibe todas las pruebas del asunto porque la fuerza de una
 * factura de tercero depende de que exista una prueba de vínculo que la cubra.
 */
export function calificar(p: Prueba, asunto: Asunto, todas: Prueba[]): Calificacion {
  const ventana = calcularVentana(asunto.fechaSolicitud);

  if (TIPOS_VINCULO.includes(p.tipo)) return calificarVinculo(p, ventana);
  if (p.tipo === 'fe_hechos') return calificarFeDeHechos(p, asunto, ventana);

  const c = nueva();
  const fecha = fechaEfectiva(p);

  if (fecha && !enVentana(fecha, ventana)) {
    c.fueraDePeriodo = true;
    c.razones.push(ETIQUETA_FUERA_DE_PERIODO);
    return c;
  }
  if (p.marca === 'no_aparece') {
    c.razones.push('Se confirmó que la marca no aparece en ningún lado.');
    return c;
  }
  if (p.productoIds.length === 0) {
    c.razones.push('No corresponde a ningún producto o servicio del registro. La relación debe ser estricta aunque aparezca la marca.');
    c.apoyos.push('2011077');
    return c;
  }

  if (TIPOS_FACTURA.includes(p.tipo)) {
    calificarFactura(p, asunto, todas, c);
  } else {
    calificarIndicio(p, asunto, c);
  }

  if (p.marca === 'modificada_altera') {
    limitar(c, asunto.config.fuerza.marcaModificada);
    c.razones.push('La marca aparece con modificaciones que sí alteran su carácter distintivo (artículo 233 de la LFPPI).');
  } else if (p.marca === 'modificada_no_altera') {
    c.razones.push('La marca aparece con modificaciones que no alteran su carácter distintivo (artículo 233 de la LFPPI).');
  } else if (p.marca === 'diferencia_por_decidir') {
    c.advertencias.push(`${AVISO_DIFERENCIA}${p.diferenciaMarca ? ` ${p.diferenciaMarca}` : ''}`);
  } else if (p.marca === 'no_consta_xml' && TIPOS_FACTURA.includes(p.tipo)) {
    if (p.marcaEnImpresa) {
      c.razones.push('La marca no consta en el XML, pero se confirmó que aparece en la representación impresa de la factura.');
    } else {
      limitar(c, asunto.config.fuerza.cfdiMarcaNoConstaXml);
      c.advertencias.push(AVISO_MARCA_NO_CONSTA);
    }
  } else if (p.marca === 'sin_determinar' || p.marca === 'no_consta_xml') {
    limitar(c, 'debil');
    c.advertencias.push('Falta determinar si la marca aparece tal como fue registrada.');
  }
  return c;
}
