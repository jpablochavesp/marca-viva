// Datos ficticios para las pruebas. Ningún nombre, RFC ni folio corresponde a alguien real.

import { CONFIGURACION_INICIAL } from '../lib/tipos.ts';
import type { Asunto, Prueba } from '../lib/tipos.ts';

export function asuntoDePrueba(): Asunto {
  return {
    denominacion: 'MARCAPRUEBA',
    tipoMarca: 'nominativa',
    clase: '30',
    productos: [
      { id: 'cafe', nombre: 'Café', palabrasClave: ['cafe molido', 'cafe en grano'] },
      { id: 'te', nombre: 'Té' },
      { id: 'miel', nombre: 'Miel' },
    ],
    titular: { nombre: 'Titular Ficticio, S.A. de C.V.', rfc: 'TIT010101AAA' },
    vinculados: [{ id: 'lic', nombre: 'Licenciataria Ficticia, S.A. de C.V.', rfc: 'LIC010101BBB', tipo: 'licenciatario' }],
    fechaSolicitud: '2026-10-15',
    config: structuredClone(CONFIGURACION_INICIAL),
  };
}

export interface OpcionesCfdi {
  fecha?: string;
  rfcEmisor?: string;
  nombreEmisor?: string;
  descripcion?: string;
  folio?: string;
  timbrado?: boolean;
}

export function xmlCfdi(o: OpcionesCfdi = {}): string {
  const fecha = o.fecha ?? '2025-03-10';
  const timbre =
    o.timbrado === false
      ? ''
      : `<cfdi:Complemento><tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" Version="1.1" UUID="00000000-aaaa-4bbb-8ccc-000000000001" FechaTimbrado="${fecha}T10:05:00" RfcProvCertif="PAC010101ZZZ"/></cfdi:Complemento>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- CFDI ficticio para pruebas -->
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="F" Folio="${o.folio ?? '101'}" Fecha="${fecha}T10:00:00" SubTotal="1000.00" Moneda="MXN" Total="1160.00" TipoDeComprobante="I" LugarExpedicion="00000">
  <cfdi:Emisor Rfc="${o.rfcEmisor ?? 'TIT010101AAA'}" Nombre="${o.nombreEmisor ?? 'Titular Ficticio, S.A. de C.V.'}" RegimenFiscal="601"/>
  <cfdi:Receptor Rfc="CLI010101DDD" Nombre="Cliente Ficticio &amp; Asociados" UsoCFDI="G01"/>
  <cfdi:Conceptos>
    <cfdi:Concepto ClaveProdServ="50201700" Cantidad="10" ClaveUnidad="H87" Unidad="Pieza" Descripcion="${o.descripcion ?? 'Café molido MARCAPRUEBA 500 g'}" ValorUnitario="100.00" Importe="1000.00"/>
  </cfdi:Conceptos>
  ${timbre}
</cfdi:Comprobante>`;
}

export function prueba(datos: Partial<Prueba> & { id: string }): Prueba {
  return {
    tipo: 'cfdi',
    descripcion: 'Prueba ficticia',
    fecha: '2025-03-10',
    fechaComprobable: true,
    productoIds: ['cafe'],
    marca: 'como_registrada',
    usuario: { tipo: 'titular' },
    timbrado: true,
    ...datos,
  };
}
