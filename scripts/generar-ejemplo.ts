// Genera el asunto ficticio de demostración: marca VARUMA y diseño, clase 25.
// Todo es inventado: nombres, RFC, folios y UUID. Ningún archivo es un comprobante fiscal real.
// Uso: node scripts/generar-ejemplo.ts

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { CONFIGURACION_INICIAL } from '../lib/tipos.ts';
import type { Asunto, Prueba } from '../lib/tipos.ts';

const TITULAR = { rfc: 'FIC200101TT1', nombre: 'Titular Ficticio de Prendas, S.A. de C.V.' };
const DISTRIBUIDORA = { rfc: 'FIC200101DD2', nombre: 'Distribuidora Ficticia del Centro, S.A. de C.V.' };
const CLIENTES = [
  { rfc: 'FIC200101C01', nombre: 'Tienda Ficticia Uno, S.A. de C.V.' },
  { rfc: 'FIC200101C02', nombre: 'Boutique Ficticia Dos, S. de R.L. de C.V.' },
  { rfc: 'FIC200101C03', nombre: 'Comercializadora Ficticia Tres, S.A. de C.V.' },
];

export const asunto: Asunto = {
  denominacion: 'VARUMA',
  tipoMarca: 'mixta',
  clase: '25',
  productos: [
    { id: 'playeras', nombre: 'Playeras', palabrasClave: ['playera'] },
    { id: 'sudaderas', nombre: 'Sudaderas', palabrasClave: ['sudadera'] },
    { id: 'gorras', nombre: 'Gorras', palabrasClave: ['gorra'] },
    { id: 'calcetines', nombre: 'Calcetines', palabrasClave: ['calcetin', 'calceta', 'calcetas'] },
  ],
  titular: { nombre: TITULAR.nombre, rfc: TITULAR.rfc },
  vinculados: [{ id: 'distribuidora', nombre: DISTRIBUIDORA.nombre, rfc: DISTRIBUIDORA.rfc, tipo: 'distribuidor' }],
  fechaSolicitud: '2026-10-15',
  config: CONFIGURACION_INICIAL,
};

interface Linea {
  descripcion: string;
  cantidad: number;
  precio: number;
}

const PLAYERA: Linea = { descripcion: 'Playera VARUMA cuello redondo algodón', cantidad: 120, precio: 145 };
const SUDADERA: Linea = { descripcion: 'Sudadera VARUMA con capucha', cantidad: 60, precio: 390 };
const GORRA: Linea = { descripcion: 'Gorra VARUMA visera curva', cantidad: 80, precio: 110 };
/** El concepto no menciona la marca: la factura queda en media hasta confirmar la representación impresa. */
const SIN_MARCA: Linea = { descripcion: 'Playera cuello redondo algodón', cantidad: 200, precio: 140 };

type Emisor = 'T' | 'D';
/** [fecha, emisor, conceptos]. Los huecos son deliberados: ver LEEME del ejemplo. */
const FACTURAS: [string, Emisor, Linea[]][] = [
  // Fuera de la ventana (anterior al 15 de octubre de 2023).
  ['2023-08-10', 'T', [PLAYERA, SUDADERA]],
  // Titular: playeras cada dos meses; sudaderas con un hueco de marzo a junio de 2025.
  ['2023-10-20', 'T', [PLAYERA, SUDADERA]],
  ['2023-12-07', 'T', [PLAYERA, SUDADERA]],
  ['2024-02-14', 'T', [PLAYERA, SUDADERA]],
  ['2024-04-09', 'T', [PLAYERA, SUDADERA]],
  ['2024-06-18', 'T', [PLAYERA, SUDADERA]],
  ['2024-08-05', 'T', [PLAYERA, SUDADERA]],
  ['2024-10-22', 'T', [PLAYERA, SUDADERA]],
  ['2024-12-03', 'T', [PLAYERA, SUDADERA]],
  ['2025-02-11', 'T', [PLAYERA, SUDADERA]],
  ['2025-05-13', 'T', [SIN_MARCA]],
  ['2025-06-17', 'T', [PLAYERA]],
  ['2025-07-08', 'T', [SUDADERA]],
  ['2025-08-19', 'T', [PLAYERA, SUDADERA]],
  ['2025-10-06', 'T', [PLAYERA, SUDADERA]],
  ['2025-12-09', 'T', [PLAYERA, SUDADERA]],
  ['2026-02-17', 'T', [PLAYERA, SUDADERA]],
  ['2026-04-14', 'T', [PLAYERA, SUDADERA]],
  ['2026-06-09', 'T', [PLAYERA, SUDADERA]],
  ['2026-08-11', 'T', [PLAYERA, SUDADERA]],
  ['2026-10-05', 'T', [PLAYERA, SUDADERA]],
  // Distribuidora: el contrato ampara playeras y sudaderas, no gorras.
  ['2024-03-12', 'D', [GORRA]],
  ['2024-09-10', 'D', [GORRA]],
  ['2025-04-08', 'D', [PLAYERA, GORRA]],
  ['2025-11-18', 'D', [GORRA]],
  ['2026-05-12', 'D', [GORRA]],
];

function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function uuid(n: number): string {
  const s = n.toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${s}`.toUpperCase();
}

function xml(n: number, fecha: string, emisor: Emisor, lineas: Linea[]): string {
  const e = emisor === 'T' ? TITULAR : DISTRIBUIDORA;
  const cliente = CLIENTES[n % CLIENTES.length];
  const subtotal = lineas.reduce((s, l) => s + l.cantidad * l.precio, 0);
  const iva = subtotal * 0.16;
  const conceptos = lineas
    .map((l) => {
      const importe = l.cantidad * l.precio;
      return `    <cfdi:Concepto ClaveProdServ="53100000" Cantidad="${l.cantidad}" ClaveUnidad="H87" Unidad="Pieza" Descripcion="${escapar(l.descripcion)}" ValorUnitario="${l.precio.toFixed(2)}" Importe="${importe.toFixed(2)}" ObjetoImp="02"/>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- CFDI FICTICIO generado para demostración. No es un comprobante fiscal. -->
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="${emisor === 'T' ? 'VAR' : 'DIS'}" Folio="${String(n).padStart(4, '0')}" Fecha="${fecha}T11:30:00" FormaPago="03" MetodoPago="PUE" SubTotal="${subtotal.toFixed(2)}" Moneda="MXN" Total="${(subtotal + iva).toFixed(2)}" TipoDeComprobante="I" Exportacion="01" LugarExpedicion="00000" NoCertificado="00000000000000000000" Sello="FICTICIO">
  <cfdi:Emisor Rfc="${e.rfc}" Nombre="${escapar(e.nombre)}" RegimenFiscal="601"/>
  <cfdi:Receptor Rfc="${cliente.rfc}" Nombre="${escapar(cliente.nombre)}" DomicilioFiscalReceptor="00000" RegimenFiscalReceptor="601" UsoCFDI="G01"/>
  <cfdi:Conceptos>
${conceptos}
  </cfdi:Conceptos>
  <cfdi:Impuestos TotalImpuestosTrasladados="${iva.toFixed(2)}"/>
  <cfdi:Complemento>
    <tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" Version="1.1" UUID="${uuid(n)}" FechaTimbrado="${fecha}T11:31:00" RfcProvCertif="FIC000000PAC" SelloCFD="FICTICIO" NoCertificadoSAT="00000000000000000000" SelloSAT="FICTICIO"/>
  </cfdi:Complemento>
</cfdi:Comprobante>
`;
}

/** Pruebas que no son XML. Se cargan como fichas ya capturadas junto con el ejemplo. */
export const pruebasAdicionales: Prueba[] = [
  {
    id: 'ej-contrato',
    tipo: 'contrato_distribucion',
    descripcion: 'Contrato de distribución entre el titular y Distribuidora Ficticia del Centro, S.A. de C.V., que ampara playeras y sudaderas',
    fecha: '2022-03-01',
    fechaComprobable: true,
    productoIds: [],
    marca: 'como_registrada',
    usuario: { tipo: 'vinculado', vinculadoId: 'distribuidora' },
    vinculo: {
      vinculadoId: 'distribuidora',
      rfc: DISTRIBUIDORA.rfc,
      vigenciaInicio: '2022-03-01',
      vigenciaFin: null,
      productoIds: ['playeras', 'sudaderas'],
    },
  },
  {
    id: 'ej-publicacion',
    tipo: 'publicacion_web',
    descripcion: 'Publicación en red social del titular que muestra sudaderas VARUMA, con fecha visible',
    fecha: '2025-04-22',
    fechaComprobable: true,
    productoIds: ['sudaderas'],
    marca: 'como_registrada',
    usuario: { tipo: 'titular' },
    inspeccion: {
      url: 'https://redsocial.invalid/varuma-ficticia/publicacion/0001',
      puntos: ['Nombre de la cuenta', 'Fecha de la publicación', 'Imagen de la sudadera con la marca'],
      fechaCaptura: '2025-04-22',
    },
  },
  {
    id: 'ej-foto-gorra',
    tipo: 'fotografia',
    descripcion: 'Fotografía de gorra con la marca VARUMA bordada, sin fecha',
    fecha: null,
    fechaComprobable: false,
    productoIds: ['gorras'],
    marca: 'como_registrada',
    usuario: { tipo: 'titular' },
  },
];

function principal(): void {
  rmSync('public/ejemplo/cfdi', { recursive: true, force: true });
  mkdirSync('public/ejemplo/cfdi', { recursive: true });
  const archivos: string[] = [];
  FACTURAS.forEach(([fecha, emisor, lineas], i) => {
    const n = i + 1;
    const nombre = `${emisor === 'T' ? 'VAR' : 'DIS'}-${String(n).padStart(4, '0')}_${fecha}.xml`;
    archivos.push(nombre);
    writeFileSync(`public/ejemplo/cfdi/${nombre}`, xml(n, fecha, emisor, lineas), 'utf8');
  });
  writeFileSync('ejemplo/cfdi.json', `${JSON.stringify(archivos, null, 2)}\n`, 'utf8');
  writeFileSync('ejemplo/asunto.json', `${JSON.stringify(asunto, null, 2)}\n`, 'utf8');
  writeFileSync('ejemplo/pruebas-adicionales.json', `${JSON.stringify(pruebasAdicionales, null, 2)}\n`, 'utf8');
  console.log(`Ejemplo generado: ${FACTURAS.length} CFDI ficticios.`);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/generar-ejemplo.ts')) principal();
