import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calificar } from '../lib/calificacion.ts';
import type { Prueba } from '../lib/tipos.ts';
import { asuntoDePrueba, prueba } from './apoyo.ts';

const asunto = asuntoDePrueba();
const sola = (p: Prueba) => calificar(p, asunto, [p]);

test('CFDI del titular en la ventana: fuerte, con verificación ante el SAT pendiente', () => {
  const c = sola(prueba({ id: 'a' }));
  assert.equal(c.fuerza, 'fuerte');
  assert.equal(c.valor, 'principal');
  assert.ok(c.advertencias.includes('Verificación ante el SAT pendiente.'));
  assert.ok(c.apoyos.includes('2004397') && c.apoyos.includes('2015428'));

  const verificada = sola(prueba({ id: 'a', satVerificado: true }));
  assert.equal(verificada.advertencias.includes('Verificación ante el SAT pendiente.'), false);
});

test('fuera de la ventana: fuera de periodo y no sirve', () => {
  for (const fecha of ['2023-10-14', '2026-10-16']) {
    const c = sola(prueba({ id: 'a', fecha }));
    assert.equal(c.fuerza, 'no_sirve');
    assert.equal(c.fueraDePeriodo, true);
    assert.match(c.razones[0], /Fuera de periodo, el IMPI no la valora/);
  }
});

test('marca ausente o producto ajeno al registro: no sirve', () => {
  assert.equal(sola(prueba({ id: 'a', marca: 'no_aparece' })).fuerza, 'no_sirve');
  const c = sola(prueba({ id: 'a', productoIds: [] }));
  assert.equal(c.fuerza, 'no_sirve');
  assert.ok(c.apoyos.includes('2011077'));
});

test('marca: solo baja a débil cuando el abogado decide que la modificación altera el carácter distintivo', () => {
  assert.equal(sola(prueba({ id: 'a', marca: 'modificada_altera' })).fuerza, 'debil');
  assert.equal(sola(prueba({ id: 'a', marca: 'modificada_no_altera' })).fuerza, 'fuerte');
  const porDecidir = sola(prueba({ id: 'a', marca: 'diferencia_por_decidir', diferenciaMarca: 'Aparece sin el diseño.' }));
  assert.equal(porDecidir.fuerza, 'fuerte');
  assert.ok(porDecidir.advertencias.some((x) => /Diferencia por decidir/.test(x) && /sin el diseño/.test(x)));
});

test('factura de tercero: media y pide el vínculo; débil si se marca que no lo hay', () => {
  const tercero = prueba({ id: 't', usuario: { tipo: 'tercero', rfc: 'TER010101CCC', nombre: 'Tercero Ficticio' } });
  const c = sola(tercero);
  assert.equal(c.fuerza, 'media');
  assert.equal(c.vinculoPorAcreditar, true);
  assert.ok(c.sugerencias.length > 0);

  const sinVinculo = sola({ ...tercero, sinVinculo: true });
  assert.equal(sinVinculo.fuerza, 'debil');
  assert.equal(sinVinculo.vinculoPorAcreditar, false);
});

test('contrato que cubre vigencia y productos sube la factura del tercero a fuerte', () => {
  const factura = prueba({ id: 'f', usuario: { tipo: 'vinculado', vinculadoId: 'lic' } });
  const contrato = prueba({
    id: 'c',
    tipo: 'contrato_licencia',
    fecha: '2020-01-15',
    productoIds: [],
    vinculo: { vinculadoId: 'lic', vigenciaInicio: '2020-01-15', vigenciaFin: null, productoIds: ['cafe'] },
  });
  assert.equal(calificar(factura, asunto, [factura, contrato]).fuerza, 'fuerte');

  const cc = calificar(contrato, asunto, [factura, contrato]);
  assert.equal(cc.valor, 'vinculo');
  assert.equal(cc.fuerza, 'no_aplica');
  assert.equal(cc.fueraDePeriodo, false);
  assert.ok(cc.razones.some((r) => /anterior a la ventana/.test(r)));
});

test('contrato que no cubre la fecha o el producto: vínculo por acreditar', () => {
  const factura = prueba({ id: 'f', usuario: { tipo: 'tercero', rfc: 'ter010101ccc' } });
  const vencido = prueba({
    id: 'c1',
    tipo: 'contrato_distribucion',
    fecha: '2020-01-15',
    vinculo: { rfc: 'TER010101CCC', vigenciaInicio: '2020-01-15', vigenciaFin: '2024-12-31', productoIds: 'todos' },
  });
  const otroProducto = prueba({
    id: 'c2',
    tipo: 'contrato_distribucion',
    fecha: '2020-01-15',
    vinculo: { rfc: 'TER010101CCC', vigenciaInicio: '2020-01-15', vigenciaFin: null, productoIds: ['miel'] },
  });
  for (const contrato of [vencido, otroProducto]) {
    const c = calificar(factura, asunto, [factura, contrato]);
    assert.equal(c.fuerza, 'media');
    assert.equal(c.vinculoPorAcreditar, true);
  }
  const vigente = { ...vencido, vinculo: { ...vencido.vinculo!, vigenciaFin: null } };
  assert.equal(calificar(factura, asunto, [factura, vigente]).fuerza, 'fuerte');
});

test('factura sin timbre: débil', () => {
  assert.equal(sola(prueba({ id: 'a', timbrado: false })).fuerza, 'debil');
});

test('indicios: media con fecha comprobable, débil sin ella, nunca principal', () => {
  const conFecha = sola(prueba({ id: 'w', tipo: 'publicacion_web', inspeccion: { url: 'https://ejemplo.invalid/p', puntos: ['Rótulo'], fechaCaptura: '2025-03-10' } }));
  assert.equal(conFecha.fuerza, 'media');
  assert.equal(conFecha.valor, 'indicio');
  assert.equal(conFecha.advertencias.length, 2);

  const foto = sola(prueba({ id: 'f', tipo: 'fotografia', fecha: null, fechaComprobable: false }));
  assert.equal(foto.fuerza, 'debil');
  assert.equal(foto.valor, 'indicio');
  assert.ok(foto.apoyos.includes('172557'));
  assert.ok(foto.sugerencias.some((s) => /fe de hechos/.test(s)));
});

test('inspección ocular sin URL ni puntos: lo advierte; usa la fecha de captura', () => {
  const c = sola(prueba({ id: 'i', tipo: 'inspeccion_ocular', fecha: null, inspeccion: { url: '', puntos: [], fechaCaptura: '2022-01-01' } }));
  assert.equal(c.fueraDePeriodo, true);
  const d = sola(prueba({ id: 'i', tipo: 'inspeccion_ocular', fecha: null, inspeccion: { url: '', puntos: [], fechaCaptura: '2025-01-01' } }));
  assert.ok(d.advertencias.some((a) => /URL exacta/.test(a)));
  assert.ok(d.advertencias.some((a) => /puntos a inspeccionar/.test(a)));
});

test('catálogo sin prueba de distribución: débil aunque tenga fecha', () => {
  const c = sola(prueba({ id: 'k', tipo: 'catalogo' }));
  assert.equal(c.fuerza, 'debil');
  assert.ok(c.apoyos.includes('166360'));
  assert.equal(sola(prueba({ id: 'k', tipo: 'catalogo', distribucionAcreditada: true })).fuerza, 'media');
});

test('fe de hechos: cuenta la fecha de cada hecho, no la del instrumento', () => {
  const dentro = sola(prueba({
    id: 'h',
    tipo: 'fe_hechos',
    fecha: '2026-11-20',
    productoIds: [],
    hechos: [
      { fecha: '2025-05-02', descripcion: 'Publicación', productoIds: ['cafe'] },
      { fecha: '2021-01-01', descripcion: 'Publicación antigua', productoIds: ['cafe'] },
    ],
  }));
  assert.equal(dentro.fuerza, 'media');
  assert.equal(dentro.valor, 'indicio');
  assert.equal(dentro.fueraDePeriodo, false);

  const fuera = sola(prueba({
    id: 'h',
    tipo: 'fe_hechos',
    fecha: '2025-05-02',
    hechos: [{ fecha: '2021-01-01', descripcion: 'Publicación antigua', productoIds: ['cafe'] }],
  }));
  assert.equal(fuera.fuerza, 'no_sirve');
  assert.equal(fuera.fueraDePeriodo, true);
});

test('la fuerza es configurable por asunto', () => {
  const otro = asuntoDePrueba();
  otro.config.fuerza.facturaTercero = 'debil';
  const p = prueba({ id: 't', usuario: { tipo: 'tercero', rfc: 'TER010101CCC' } });
  assert.equal(calificar(p, otro, [p]).fuerza, 'debil');
});

test('el contrato se evalúa por concepto: lo amparado sube a fuerte, lo demás queda en media', () => {
  const factura = prueba({ id: 'f', productoIds: ['cafe', 'miel'], usuario: { tipo: 'vinculado', vinculadoId: 'lic' } });
  const contrato = prueba({
    id: 'c',
    tipo: 'contrato_distribucion',
    fecha: '2020-01-15',
    vinculo: { vinculadoId: 'lic', vigenciaInicio: '2020-01-15', vigenciaFin: null, productoIds: ['cafe'] },
  });
  const c = calificar(factura, asunto, [factura, contrato]);
  assert.deepEqual(c.fuerzaPorProducto, { cafe: 'fuerte', miel: 'media' });
  assert.equal(c.fuerza, 'fuerte');
  assert.equal(c.vinculoPorAcreditar, true);
  assert.deepEqual(c.productosPorAcreditar, ['miel']);
});

test('la marca no consta en el XML: media con aviso; fuerte al marcar la casilla de la factura impresa', () => {
  const c = sola(prueba({ id: 'n', marca: 'no_consta_xml' }));
  assert.equal(c.fuerza, 'media');
  assert.equal(c.valor, 'principal');
  assert.ok(c.advertencias.includes('La marca no consta en el XML; confirma que aparece en la factura impresa.'));

  const marcada = sola(prueba({ id: 'n', marca: 'no_consta_xml', marcaEnImpresa: true }));
  assert.equal(marcada.fuerza, 'fuerte');
  assert.equal(marcada.advertencias.some((a) => /no consta en el XML/.test(a)), false);
});

test('la marca no consta en el XML y el producto no es del registro: no sirve', () => {
  assert.equal(sola(prueba({ id: 'n', marca: 'no_consta_xml', productoIds: [] })).fuerza, 'no_sirve');
});
