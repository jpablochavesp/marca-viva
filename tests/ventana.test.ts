import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calcularVentana, enVentana, esFechaValida, fechaEnTexto, reglamentoAplicable } from '../lib/ventana.ts';

test('la ventana va de la misma fecha tres años atrás al día de presentación, inclusive', () => {
  const v = calcularVentana('2026-10-15');
  assert.equal(v.inicio, '2023-10-15');
  assert.equal(v.fin, '2026-10-15');
  assert.equal(enVentana('2023-10-15', v), true);
  assert.equal(enVentana('2026-10-15', v), true);
  assert.equal(enVentana('2023-10-14', v), false);
  assert.equal(enVentana('2026-10-16', v), false);
});

test('los meses de la ventana van del mes de inicio al mes de la solicitud', () => {
  const v = calcularVentana('2026-10-15');
  assert.equal(v.meses[0], '2023-10');
  assert.equal(v.meses[v.meses.length - 1], '2026-10');
  assert.equal(v.meses.length, 37);
  assert.equal(new Set(v.meses).size, 37);
});

test('solicitud de 29 de febrero: el inicio es 28 de febrero', () => {
  assert.equal(calcularVentana('2028-02-29').inicio, '2025-02-28');
});

test('rechaza fechas inválidas', () => {
  assert.equal(esFechaValida('2026-02-30'), false);
  assert.equal(esFechaValida('15/10/2026'), false);
  assert.throws(() => calcularVentana('2026-13-01'));
});

test('fecha en texto', () => {
  assert.equal(fechaEnTexto('2026-10-15'), '15 de octubre de 2026');
});

test('reglamento aplicable según la fecha de la solicitud', () => {
  const anterior = reglamentoAplicable('2026-07-21', '2026-07-22', false);
  assert.equal(anterior.articulo, 'artículo 62');
  assert.equal(anterior.soloPorNumero, true);
  assert.match(anterior.nota, /por confirmar/);

  const posterior = reglamentoAplicable('2026-10-15', '2026-07-22', false);
  assert.equal(posterior.articulo, 'artículo 121');
  assert.equal(reglamentoAplicable('2026-07-22', '2026-07-22', true).articulo, 'artículo 121');
  assert.doesNotMatch(reglamentoAplicable('2026-07-22', '2026-07-22', true).nota, /por confirmar/);
});
