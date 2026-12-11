// Lectura determinista del CFDI en XML. Aquí no interviene la IA.

import type { Asunto, Cfdi, ConceptoCfdi, Prueba, RelacionConcepto, Usuario } from './tipos.ts';
import { esFechaValida } from './ventana.ts';
import { atributo, hijo, hijos, parsearXml } from './xml.ts';
import type { NodoXml } from './xml.ts';

function numero(valor: string): number | null {
  if (valor.trim() === '') return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function leerConcepto(nodo: NodoXml): ConceptoCfdi {
  return {
    claveProdServ: atributo(nodo, 'ClaveProdServ'),
    noIdentificacion: atributo(nodo, 'NoIdentificacion'),
    cantidad: numero(atributo(nodo, 'Cantidad')),
    claveUnidad: atributo(nodo, 'ClaveUnidad'),
    unidad: atributo(nodo, 'Unidad'),
    descripcion: atributo(nodo, 'Descripcion'),
    valorUnitario: numero(atributo(nodo, 'ValorUnitario')),
    importe: numero(atributo(nodo, 'Importe')),
  };
}

export function leerCfdi(xml: string): Cfdi {
  const raiz = parsearXml(xml);
  if (raiz.local !== 'Comprobante') {
    throw new Error(`El XML no es un CFDI: el elemento raíz es "${raiz.nombre}" y se esperaba "Comprobante".`);
  }
  const fechaHora = atributo(raiz, 'Fecha');
  const fecha = fechaHora.slice(0, 10);
  if (!esFechaValida(fecha)) {
    throw new Error('El CFDI no tiene una fecha de emisión válida.');
  }
  const emisor = hijo(raiz, 'Emisor');
  const receptor = hijo(raiz, 'Receptor');
  if (!emisor || !receptor) throw new Error('El CFDI no tiene emisor o receptor.');

  const nodoConceptos = hijo(raiz, 'Conceptos');
  const conceptos = nodoConceptos ? hijos(nodoConceptos, 'Concepto').map(leerConcepto) : [];

  let timbre: Cfdi['timbre'] = null;
  for (const complemento of hijos(raiz, 'Complemento')) {
    const tfd = hijo(complemento, 'TimbreFiscalDigital');
    if (tfd && atributo(tfd, 'UUID')) {
      timbre = {
        uuid: atributo(tfd, 'UUID').toUpperCase(),
        fechaTimbrado: atributo(tfd, 'FechaTimbrado'),
        rfcProvCertif: atributo(tfd, 'RfcProvCertif'),
      };
    }
  }

  return {
    version: atributo(raiz, 'Version'),
    serie: atributo(raiz, 'Serie'),
    folio: atributo(raiz, 'Folio'),
    fechaHora,
    fecha,
    tipoDeComprobante: atributo(raiz, 'TipoDeComprobante'),
    moneda: atributo(raiz, 'Moneda'),
    lugarExpedicion: atributo(raiz, 'LugarExpedicion'),
    subTotal: numero(atributo(raiz, 'SubTotal')),
    total: numero(atributo(raiz, 'Total')),
    emisor: {
      rfc: atributo(emisor, 'Rfc').toUpperCase(),
      nombre: atributo(emisor, 'Nombre'),
      regimenFiscal: atributo(emisor, 'RegimenFiscal'),
    },
    receptor: {
      rfc: atributo(receptor, 'Rfc').toUpperCase(),
      nombre: atributo(receptor, 'Nombre'),
      usoCfdi: atributo(receptor, 'UsoCFDI'),
    },
    conceptos,
    timbre,
  };
}

/** Minúsculas, sin acentos y con espacios simples, para comparar textos. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

function contiene(texto: string, buscado: string): boolean {
  if (!buscado) return false;
  return ` ${texto} `.includes(` ${buscado} `);
}

/**
 * Relación por coincidencia de texto entre cada concepto y el registro.
 * Es el punto de partida sin IA; el abogado puede corregirla a mano.
 * La relación con el producto del registro es estricta. Que el concepto no mencione
 * la marca no descarta la factura.
 */
export function relacionarConceptos(cfdi: Cfdi, asunto: Asunto): RelacionConcepto[] {
  const marca = normalizar(asunto.denominacion);
  return cfdi.conceptos.map((concepto, indice) => {
    const descripcion = normalizar(concepto.descripcion);
    let productoId: string | null = null;
    let mejor = 0;
    for (const producto of asunto.productos) {
      for (const clave of [producto.nombre, ...(producto.palabrasClave ?? [])]) {
        const c = normalizar(clave);
        if (c.length > mejor && contiene(descripcion, c)) {
          mejor = c.length;
          productoId = producto.id;
        }
      }
    }
    return { indice, mencionaMarca: contiene(descripcion, marca), productoId };
  });
}

export function identificarUsuario(cfdi: Cfdi, asunto: Asunto): Usuario {
  const rfc = cfdi.emisor.rfc;
  const nombre = normalizar(cfdi.emisor.nombre);
  const coincide = (otroRfc: string | undefined, otroNombre: string) =>
    (otroRfc && rfc && otroRfc.toUpperCase() === rfc) || (nombre !== '' && normalizar(otroNombre) === nombre);

  if (coincide(asunto.titular.rfc, asunto.titular.nombre)) return { tipo: 'titular' };
  for (const v of asunto.vinculados) {
    if (coincide(v.rfc, v.nombre)) return { tipo: 'vinculado', vinculadoId: v.id };
  }
  return { tipo: 'tercero', nombre: cfdi.emisor.nombre, rfc };
}

/** Arma la ficha inicial de un CFDI. Todo lo que resulta puede corregirse a mano. */
export function fichaDesdeCfdi(xml: string, archivo: string, asunto: Asunto, id: string): Prueba {
  const cfdi = leerCfdi(xml);
  const relaciones = relacionarConceptos(cfdi, asunto);
  const utiles = relaciones.filter((r) => r.productoId !== null);
  const productoIds = [...new Set(utiles.map((r) => r.productoId as string))];
  const marcaEnXml =
    relaciones.some((r) => r.mencionaMarca) || contiene(normalizar(cfdi.emisor.nombre), normalizar(asunto.denominacion));
  const folio = [cfdi.serie, cfdi.folio].filter(Boolean).join('-');
  return {
    id,
    tipo: 'cfdi',
    archivo,
    descripcion: `CFDI ${folio || 'sin folio'} emitido por ${cfdi.emisor.nombre || cfdi.emisor.rfc} a ${cfdi.receptor.nombre || cfdi.receptor.rfc}`,
    fecha: cfdi.fecha,
    fechaComprobable: true,
    productoIds,
    marca: marcaEnXml ? 'como_registrada' : 'no_consta_xml',
    marcaEnImpresa: false,
    usuario: identificarUsuario(cfdi, asunto),
    timbrado: cfdi.timbre !== null,
    satVerificado: false,
    cfdi,
    relaciones,
  };
}
