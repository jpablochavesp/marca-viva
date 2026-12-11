import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fichaDesdeCfdi, leerCfdi, normalizar } from '../lib/cfdi.ts';
import { parsearXml } from '../lib/xml.ts';
import { asuntoDePrueba, xmlCfdi } from './apoyo.ts';

test('el lector de XML entiende atributos, entidades, comentarios y CDATA', () => {
  const raiz = parsearXml('<?xml version="1.0"?><!-- c --><a x="1 &gt; 0" y=\'dos\'><b:c/><d><![CDATA[<crudo>]]> y &amp; texto</d></a>');
  assert.equal(raiz.nombre, 'a');
  assert.equal(raiz.atributos.x, '1 > 0');
  assert.equal(raiz.atributos.y, 'dos');
  assert.equal(raiz.hijos[0].local, 'c');
  assert.equal(raiz.hijos[1].texto, '<crudo> y & texto');
});

test('el lector de XML rechaza documentos mal formados', () => {
  assert.throws(() => parsearXml('<a><b></a>'));
  assert.throws(() => parsearXml('<a>'));
  assert.throws(() => parsearXml('sin etiquetas'));
});

test('lee de forma determinista los datos del CFDI', () => {
  const c = leerCfdi(xmlCfdi());
  assert.equal(c.version, '4.0');
  assert.equal(c.fecha, '2025-03-10');
  assert.equal(c.fechaHora, '2025-03-10T10:00:00');
  assert.equal(c.serie, 'F');
  assert.equal(c.folio, '101');
  assert.equal(c.emisor.rfc, 'TIT010101AAA');
  assert.equal(c.receptor.nombre, 'Cliente Ficticio & Asociados');
  assert.equal(c.subTotal, 1000);
  assert.equal(c.total, 1160);
  assert.equal(c.conceptos.length, 1);
  assert.equal(c.conceptos[0].descripcion, 'Café molido MARCAPRUEBA 500 g');
  assert.equal(c.conceptos[0].cantidad, 10);
  assert.equal(c.conceptos[0].importe, 1000);
  assert.equal(c.timbre?.uuid, '00000000-AAAA-4BBB-8CCC-000000000001');
});

test('detecta un CFDI sin timbre y un XML que no es CFDI', () => {
  assert.equal(leerCfdi(xmlCfdi({ timbrado: false })).timbre, null);
  assert.throws(() => leerCfdi('<factura/>'), /no es un CFDI/);
});

test('normalizar quita acentos, mayúsculas y signos', () => {
  assert.equal(normalizar('  Café-Molido,  MARCAPRUEBA® '), 'cafe molido marcaprueba');
});

test('la ficha relaciona el concepto con la marca y el producto del registro', () => {
  const asunto = asuntoDePrueba();
  const ficha = fichaDesdeCfdi(xmlCfdi(), 'f101.xml', asunto, 'p1');
  assert.equal(ficha.marca, 'como_registrada');
  assert.deepEqual(ficha.productoIds, ['cafe']);
  assert.equal(ficha.usuario.tipo, 'titular');
  assert.equal(ficha.timbrado, true);
  assert.equal(ficha.fecha, '2025-03-10');
});

test('la ficha distingue marca que no consta en el XML, producto ajeno al registro y emisor', () => {
  const asunto = asuntoDePrueba();
  const sinMarca = fichaDesdeCfdi(xmlCfdi({ descripcion: 'Café molido genérico 500 g' }), 'a.xml', asunto, 'a');
  assert.equal(sinMarca.marca, 'no_consta_xml');
  assert.deepEqual(sinMarca.productoIds, ['cafe']);

  const enEmisor = fichaDesdeCfdi(xmlCfdi({ descripcion: 'Café molido 500 g', nombreEmisor: 'Marcaprueba Ficticia, S.A. de C.V.', rfcEmisor: 'TER010101CCC' }), 'a2.xml', asunto, 'a2');
  assert.equal(enEmisor.marca, 'como_registrada');

  const otroProducto = fichaDesdeCfdi(xmlCfdi({ descripcion: 'Galletas MARCAPRUEBA' }), 'b.xml', asunto, 'b');
  assert.equal(otroProducto.marca, 'como_registrada');
  assert.deepEqual(otroProducto.productoIds, []);

  const licenciataria = fichaDesdeCfdi(xmlCfdi({ rfcEmisor: 'LIC010101BBB', nombreEmisor: 'Licenciataria Ficticia' }), 'c.xml', asunto, 'c');
  assert.deepEqual(licenciataria.usuario, { tipo: 'vinculado', vinculadoId: 'lic' });

  const tercero = fichaDesdeCfdi(xmlCfdi({ rfcEmisor: 'TER010101CCC', nombreEmisor: 'Tercero Ficticio' }), 'd.xml', asunto, 'd');
  assert.equal(tercero.usuario.tipo, 'tercero');
  assert.equal(tercero.usuario.rfc, 'TER010101CCC');
});

test('no confunde "te" dentro de otra palabra con el producto Té', () => {
  const asunto = asuntoDePrueba();
  const ficha = fichaDesdeCfdi(xmlCfdi({ descripcion: 'Chocolate MARCAPRUEBA' }), 'e.xml', asunto, 'e');
  assert.deepEqual(ficha.productoIds, []);
});
