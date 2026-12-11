import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calcularCobertura } from '../lib/cobertura.ts';
import type { Prueba } from '../lib/tipos.ts';
import { calcularVentana } from '../lib/ventana.ts';
import { asuntoDePrueba, prueba } from './apoyo.ts';

const asunto = asuntoDePrueba();
const meses = calcularVentana(asunto.fechaSolicitud).meses;

/** Una factura del titular por cada mes indicado, el día 15 (el día 20 en el primer mes de la ventana). */
function facturas(lista: string[], productoId: string): Prueba[] {
  return lista.map((mes) =>
    prueba({ id: `${productoId}-${mes}`, fecha: `${mes}-${mes === meses[0] ? '20' : '15'}`, productoIds: [productoId] }),
  );
}

function fila(pruebas: Prueba[], productoId: string) {
  const fila = calcularCobertura(asunto, pruebas).filas.find((f) => f.productoId === productoId);
  assert.ok(fila);
  return fila;
}

test('factura cada mes: verde, sin periodos sin factura', () => {
  const f = fila(facturas(meses, 'cafe'), 'cafe');
  assert.equal(f.nivel, 'verde');
  assert.equal(f.operaciones, 37);
  assert.equal(f.usoEsporadico, false);
  assert.ok(f.celdas.every((c) => c.nivel === 'fuerte' && c.cubierto));
});

test('producto sin ninguna prueba en la ventana: rojo', () => {
  const f = fila(facturas(meses, 'cafe'), 'miel');
  assert.equal(f.nivel, 'rojo');
  assert.equal(f.operaciones, 0);
  assert.equal(f.usoEsporadico, false);
});

test('huecos de dos meses siguen en verde; de tres o más, ámbar', () => {
  const sinDos = meses.filter((m) => m !== '2024-05' && m !== '2024-06');
  assert.equal(fila(facturas(sinDos, 'cafe'), 'cafe').nivel, 'verde');

  const sinTres = sinDos.filter((m) => m !== '2024-07');
  const f = fila(facturas(sinTres, 'cafe'), 'cafe');
  assert.equal(f.nivel, 'ambar');
  assert.deepEqual(f.rachasSinFactura, [{ desde: '2024-05', hasta: '2024-07', meses: 3 }]);
});

test('el umbral de ámbar es configurable', () => {
  const otro = asuntoDePrueba();
  otro.config.mesesAlertaAmbar = 2;
  const sinDos = meses.filter((m) => m !== '2024-05' && m !== '2024-06');
  const f = calcularCobertura(otro, facturas(sinDos, 'cafe')).filas[0];
  assert.equal(f.nivel, 'ambar');
});

test('menos de cuatro operaciones: aviso de uso esporádico', () => {
  const f = fila(facturas(['2024-01', '2025-01', '2026-01'], 'te'), 'te');
  assert.equal(f.operaciones, 3);
  assert.equal(f.usoEsporadico, true);
  assert.equal(f.nivel, 'ambar');
});

test('los indicios no cubren un mes por sí solos: corroboran', () => {
  const foto = prueba({ id: 'pub', tipo: 'publicacion_web', fecha: '2025-02-10', productoIds: ['miel'], inspeccion: { url: 'https://ejemplo.invalid/p', puntos: ['Publicación'], fechaCaptura: '2025-02-10' } });
  const f = fila([foto], 'miel');
  const celda = f.celdas.find((c) => c.mes === '2025-02');
  assert.ok(celda);
  assert.equal(celda.cubierto, false);
  assert.equal(celda.nivel, 'debil');
  assert.deepEqual(celda.corroboraciones, ['pub']);
  assert.equal(f.nivel, 'ambar');
  assert.equal(f.soloIndicios, true);
  assert.equal(f.operaciones, 0);
});

test('pruebas fuera de periodo no cuentan para la matriz y se reportan aparte', () => {
  const fuera = prueba({ id: 'vieja', fecha: '2023-01-10', productoIds: ['miel'] });
  const c = calcularCobertura(asunto, [fuera]);
  assert.deepEqual(c.fueraDePeriodo, ['vieja']);
  assert.equal(c.filas.find((f) => f.productoId === 'miel')?.nivel, 'rojo');
});

test('factura de tercero: celda media, cuenta como operación y se reporta el vínculo', () => {
  const tercero = prueba({ id: 't', usuario: { tipo: 'tercero', rfc: 'TER010101CCC' } });
  const c = calcularCobertura(asunto, [tercero]);
  const celda = c.filas[0].celdas.find((x) => x.mes === '2025-03');
  assert.equal(celda?.nivel, 'media');
  assert.equal(celda?.cubierto, true);
  assert.deepEqual(c.vinculosPorAcreditar, ['t']);
});

test('fe de hechos: cada hecho se ubica en su mes; indicio sin fecha queda listado aparte', () => {
  const fe = prueba({
    id: 'fe',
    tipo: 'fe_hechos',
    fecha: '2026-11-20',
    productoIds: [],
    hechos: [
      { fecha: '2024-03-05', descripcion: 'Hecho uno', productoIds: ['te'] },
      { fecha: '2025-08-09', descripcion: 'Hecho dos', productoIds: ['te'] },
    ],
  });
  const foto = prueba({ id: 'foto', tipo: 'fotografia', fecha: null, fechaComprobable: false, productoIds: ['te'] });
  const f = fila([fe, foto], 'te');
  assert.deepEqual(f.celdas.filter((c) => c.corroboraciones.includes('fe')).map((c) => c.mes), ['2024-03', '2025-08']);
  assert.deepEqual(f.sinFecha, ['foto']);
});

test('factura de tercero con contrato parcial: cada producto recibe su propia fuerza', () => {
  const factura = prueba({ id: 'f', productoIds: ['cafe', 'miel'], usuario: { tipo: 'vinculado', vinculadoId: 'lic' } });
  const contrato = prueba({
    id: 'c',
    tipo: 'contrato_distribucion',
    fecha: '2020-01-15',
    vinculo: { vinculadoId: 'lic', vigenciaInicio: '2020-01-15', vigenciaFin: null, productoIds: ['cafe'] },
  });
  const c = calcularCobertura(asunto, [factura, contrato]);
  const nivel = (id: string) => c.filas.find((f) => f.productoId === id)?.celdas.find((x) => x.mes === '2025-03')?.nivel;
  assert.equal(nivel('cafe'), 'fuerte');
  assert.equal(nivel('miel'), 'media');
  assert.deepEqual(c.vinculosPorAcreditar, ['f']);
});

test('distingue producto sin ninguna prueba de producto que solo tiene pruebas sin fecha', () => {
  const foto = prueba({ id: 'foto', tipo: 'fotografia', fecha: null, fechaComprobable: false, productoIds: ['te'] });
  const c = calcularCobertura(asunto, [foto]);
  const te = c.filas.find((f) => f.productoId === 'te');
  const miel = c.filas.find((f) => f.productoId === 'miel');
  assert.equal(te?.nivel, 'rojo');
  assert.equal(te?.soloSinFecha, true);
  assert.equal(miel?.nivel, 'rojo');
  assert.equal(miel?.soloSinFecha, false);
});

test('las diferencias de marca por decidir se listan y no bajan la cobertura', () => {
  const p = prueba({ id: 'dif', marca: 'diferencia_por_decidir' });
  const c = calcularCobertura(asunto, [p]);
  assert.deepEqual(c.diferenciasPorDecidir, ['dif']);
  assert.equal(c.filas[0].celdas.find((x) => x.mes === '2025-03')?.nivel, 'fuerte');
});
