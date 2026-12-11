// Lee el asunto ficticio con la misma lógica de la aplicación y muestra la cobertura.
// Uso: node scripts/verificar-ejemplo.ts
import { readdirSync, readFileSync } from 'node:fs';
import { fichaDesdeCfdi } from '../lib/cfdi.ts';
import { capituloEnTexto, generarCapitulo } from '../lib/capitulo.ts';
import { calcularCobertura } from '../lib/cobertura.ts';
import type { Asunto, Prueba } from '../lib/tipos.ts';

const asunto: Asunto = JSON.parse(readFileSync('ejemplo/asunto.json', 'utf8'));
const adicionales: Prueba[] = JSON.parse(readFileSync('ejemplo/pruebas-adicionales.json', 'utf8'));
const pruebas: Prueba[] = readdirSync('public/ejemplo/cfdi')
  .sort()
  .map((archivo) => fichaDesdeCfdi(readFileSync(`public/ejemplo/cfdi/${archivo}`, 'utf8'), archivo, asunto, archivo))
  .concat(adicionales);

const c = calcularCobertura(asunto, pruebas);
const SIMBOLO = { fuerte: 'F', media: 'M', debil: 'd', ninguna: '.' };
console.log(`Ventana: ${c.ventana.inicio} a ${c.ventana.fin} (${c.ventana.meses.length} meses calendario)`);
for (const f of c.filas) {
  const celdas = f.celdas.map((x) => SIMBOLO[x.nivel]).join('');
  const huecos = f.rachasSinFactura.map((r) => `${r.desde} a ${r.hasta} (${r.meses})`).join('; ');
  console.log(`${f.productoId.padEnd(11)} ${celdas} ${f.nivel.padEnd(6)} operaciones=${f.operaciones} esporadico=${f.usoEsporadico} huecos=[${huecos}]`);
}
if (process.argv.includes('--capitulo')) {
  const cap = generarCapitulo(asunto, pruebas, c);
  console.log(`\n${capituloEnTexto(cap)}\n\nNOTAS PARA EL ABOGADO\n${cap.notas.map((n) => `- ${n}`).join('\n')}\n`);
}
console.log('Fuera de periodo:', c.fueraDePeriodo.join(', '));
console.log('No sirven:', c.noSirven.join(', '));
console.log('Vínculo por acreditar:', c.vinculosPorAcreditar.join(', '));
