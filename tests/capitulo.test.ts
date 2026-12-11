import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capituloEnTexto, generarCapitulo } from '../lib/capitulo.ts';
import { calcularCobertura } from '../lib/cobertura.ts';
import { asuntoDePrueba, prueba } from './apoyo.ts';

const asunto = asuntoDePrueba();
const factura = prueba({ id: 'f1' });
const vieja = prueba({ id: 'f0', fecha: '2022-01-10' });
const deTercero = prueba({ id: 'f2', fecha: '2025-06-01', productoIds: ['cafe', 'miel'], usuario: { tipo: 'vinculado', vinculadoId: 'lic' } });
const contrato = prueba({
  id: 'c1',
  tipo: 'contrato_licencia',
  fecha: '2020-01-15',
  productoIds: [],
  vinculo: { vinculadoId: 'lic', vigenciaInicio: '2020-01-15', vigenciaFin: null, productoIds: ['cafe'] },
});
const foto = prueba({ id: 'x1', tipo: 'fotografia', fecha: null, fechaComprobable: false, descripcion: 'Fotografía del empaque.' });
const web = prueba({ id: 'w1', tipo: 'publicacion_web', fecha: '2025-04-02', inspeccion: { url: 'https://ejemplo.invalid/p/1', puntos: ['Nombre de la cuenta', 'Fecha de la publicación'], fechaCaptura: '2025-04-02' } });
const fe = prueba({ id: 'h1', tipo: 'fe_hechos', fecha: '2026-11-01', productoIds: [], descripcion: 'Fe de hechos ficticia', hechos: [{ fecha: '2025-02-02', descripcion: 'Publicación del producto', productoIds: ['cafe'] }] });
const pruebas = [web, fe, foto, contrato, deTercero, vieja, factura];
const capitulo = generarCapitulo(asunto, pruebas, calcularCobertura(asunto, pruebas));
const texto = capituloEnTexto(capitulo);

test('el capítulo numera solo las pruebas que sirven, facturas primero y vínculos al final', () => {
  assert.deepEqual(capitulo.pruebas.map((p) => p.id), ['f1', 'f2', 'x1', 'c1', 'h1', 'w1']);
  assert.deepEqual(capitulo.pruebas.map((p) => p.numero), [1, 2, 3, 4, 5, 6]);
  assert.equal(texto.includes('2022'), false);
});

test('cada prueba se relaciona con el hecho que acredita', () => {
  assert.match(capitulo.pruebas[0].texto, /se acredita el uso de la marca MARCAPRUEBA en café, el 10 de marzo de 2025, por parte de la persona titular del registro/);
  assert.match(capitulo.pruebas[1].texto, /café y miel/);
  assert.match(capitulo.pruebas[1].texto, /se acredita con la prueba marcada con el número 4/);
  assert.match(capitulo.pruebas[3].texto, /se acredita el vínculo entre Licenciataria Ficticia/);
});

test('cita la ventana y los fundamentos, sin guiones largos', () => {
  assert.match(capitulo.introduccion, /artículos 233, 235 y 260, fracción II/);
  assert.match(capitulo.introduccion, /del 15 de octubre de 2023 al 15 de octubre de 2026/);
  assert.match(capitulo.introduccion, /artículo 121/);
  assert.equal(/[—–]/.test(texto + capitulo.notas.join(' ')), false);
});

test('los pendientes van en notas para el abogado, fuera del escrito', () => {
  assert.ok(capitulo.notas.some((n) => /Prueba 2: falta acreditar el vínculo.*miel/.test(n)));
  assert.ok(capitulo.notas.some((n) => /Prueba 3: no tiene fecha/.test(n)));
  assert.ok(capitulo.notas.some((n) => /respecto de té: riesgo de caducidad parcial/.test(n)));
  assert.equal(texto.includes('Prueba 2: falta'), false);
});

test('clasifica en documental privada, documental pública e inspección, con numeración corrida', () => {
  assert.deepEqual(capitulo.pruebas.map((p) => p.grupo), [0, 0, 0, 0, 1, 2]);
  assert.ok(capitulo.pruebas.slice(0, 4).every((p) => p.texto.startsWith('LA DOCUMENTAL PRIVADA,')));
  assert.ok(capitulo.pruebas[4].texto.startsWith('LA DOCUMENTAL PÚBLICA, consistente en la fe de hechos notarial'));
  assert.match(capitulo.pruebas[5].texto, /^LA INSPECCIÓN, que se solicita a esa autoridad practicar en el sitio de internet que se localiza en la liga https:\/\/ejemplo\.invalid\/p\/1, a fin de que constate los puntos siguientes: 1\) Nombre de la cuenta; 2\) Fecha de la publicación\./);
  assert.ok(texto.indexOf('I. DOCUMENTALES PRIVADAS') < texto.indexOf('II. DOCUMENTALES PÚBLICAS'));
  assert.ok(texto.indexOf('II. DOCUMENTALES PÚBLICAS') < texto.indexOf('III. INSPECCIÓN A SITIOS DE INTERNET'));
  assert.equal(capitulo.notas[0], 'Agregar el fundamento procesal de cada prueba; verificar el ordenamiento adjetivo aplicable.');
});
