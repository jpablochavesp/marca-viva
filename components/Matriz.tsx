'use client';

import { useState } from 'react';
import type { Celda, Cobertura, NivelCelda, NivelProducto } from '@/lib/cobertura.ts';
import { ESTILO_FUERZA, ETIQUETA_FUERZA, ETIQUETA_TIPO } from '@/lib/etiquetas.ts';
import { fuerzaPara } from '@/lib/calificacion.ts';
import type { Asunto, Prueba } from '@/lib/tipos.ts';
import { fechaEnTexto, mesEnTexto } from '@/lib/ventana.ts';

const INICIALES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export const ESTILO_CELDA: Record<NivelCelda, string> = {
  fuerte: 'bg-emerald-700',
  media: 'bg-emerald-300',
  debil: 'bg-stone-300',
  ninguna: 'bg-white',
};

const TEXTO_CELDA: Record<NivelCelda, string> = {
  fuerte: 'factura fuerte',
  media: 'factura media',
  debil: 'solo indicios o prueba débil',
  ninguna: 'sin prueba',
};

export const SEMAFORO: Record<NivelProducto, { texto: string; estilo: string; punto: string }> = {
  rojo: { texto: 'Rojo', estilo: 'bg-red-50 text-red-900 ring-red-200', punto: 'bg-red-600' },
  ambar: { texto: 'Ámbar', estilo: 'bg-amber-50 text-amber-950 ring-amber-200', punto: 'bg-amber-500' },
  verde: { texto: 'Verde', estilo: 'bg-emerald-50 text-emerald-900 ring-emerald-200', punto: 'bg-emerald-600' },
};

export function Semaforo({ nivel }: { nivel: NivelProducto }) {
  const s = SEMAFORO[nivel];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.estilo}`}>
      <span className={`h-2 w-2 rounded-full ${s.punto}`} aria-hidden />
      {s.texto}
    </span>
  );
}

interface Props {
  asunto: Asunto;
  pruebas: Prueba[];
  cobertura: Cobertura;
  onVerPrueba: (id: string) => void;
}

export function Matriz({ asunto, pruebas, cobertura, onVerPrueba }: Props) {
  const [seleccion, setSeleccion] = useState<{ productoId: string; mes: string } | null>(null);
  const { ventana, filas } = cobertura;
  const meses = ventana.meses;
  const primerParcial = !ventana.inicio.endsWith('-01');
  const esParcial = (i: number) => (i === 0 && primerParcial) || i === meses.length - 1;

  const anios: { anio: string; cuantos: number }[] = [];
  for (const m of meses) {
    const anio = m.slice(0, 4);
    const ultimo = anios[anios.length - 1];
    if (ultimo && ultimo.anio === anio) ultimo.cuantos += 1;
    else anios.push({ anio, cuantos: 1 });
  }

  const filaSel = seleccion ? filas.find((f) => f.productoId === seleccion.productoId) : undefined;
  const celdaSel: Celda | undefined = filaSel?.celdas.find((c) => c.mes === seleccion?.mes);
  const nombre = (id: string) => asunto.productos.find((p) => p.id === id)?.nombre ?? id;
  const porId = new Map(pruebas.map((p) => [p.id, p]));

  if (pruebas.length === 0) {
    return <p className="text-sm text-stone-500">Cargue pruebas para ver la matriz de cobertura.</p>;
  }

  const cuenta = (n: NivelProducto) => filas.filter((f) => f.nivel === n).length;
  const resumen: { nivel: NivelProducto; titulo: string; detalle: string }[] = [
    { nivel: 'rojo', titulo: 'Sin prueba en la ventana', detalle: 'Riesgo de caducidad parcial' },
    { nivel: 'ambar', titulo: 'Con periodos sin factura', detalle: 'Alerta de solidez' },
    { nivel: 'verde', titulo: 'Con cobertura mensual', detalle: 'Sin alertas' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {resumen.map((r) => (
          <div key={r.nivel} className="flex items-center gap-4 rounded-lg border border-stone-200 bg-white px-5 py-4">
            <span className={`text-4xl font-semibold tabular-nums ${cuenta(r.nivel) === 0 ? 'text-stone-300' : 'text-stone-900'}`}>{cuenta(r.nivel)}</span>
            <span>
              <span className="flex items-center gap-2 text-sm font-medium text-stone-900">
                <span className={`h-2.5 w-2.5 rounded-full ${SEMAFORO[r.nivel].punto}`} aria-hidden />
                {r.titulo}
              </span>
              <span className="block text-xs text-stone-500">{r.detalle} · {cuenta(r.nivel) === 1 ? 'producto' : 'productos'} en {SEMAFORO[r.nivel].texto.toLowerCase()}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-stone-900">
            {asunto.denominacion || 'Marca'}, clase {asunto.clase}
          </h2>
          <p className="text-sm text-stone-600">
            Ventana: del <strong className="font-semibold text-stone-900">{fechaEnTexto(ventana.inicio)}</strong> al{' '}
            <strong className="font-semibold text-stone-900">{fechaEnTexto(ventana.fin)}</strong>
          </p>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="border-separate border-spacing-0 text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-white" />
                {anios.map((a) => (
                  <th key={a.anio} colSpan={a.cuantos} className="border-l border-stone-300 px-1 pb-1 text-left font-semibold text-stone-700">
                    {a.anio}
                  </th>
                ))}
                <th />
              </tr>
              <tr>
                <th className="sticky left-0 z-10 min-w-36 bg-white pr-3 text-left font-medium text-stone-500">Producto o servicio</th>
                {meses.map((m, i) => (
                  <th
                    key={m}
                    title={`${mesEnTexto(m)}${esParcial(i) ? ' (mes parcial)' : ''}`}
                    className={`w-5 min-w-5 pb-1 text-center font-medium ${m.endsWith('-01') || i === 0 ? 'border-l border-stone-300' : ''} ${
                      esParcial(i) ? 'text-stone-400 italic' : 'text-stone-500'
                    }`}
                  >
                    {INICIALES[Number(m.slice(5, 7)) - 1]}
                    {esParcial(i) ? <span aria-hidden>*</span> : null}
                  </th>
                ))}
                <th className="pl-3 text-left font-medium text-stone-500">Operaciones</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.productoId}>
                  <th className="sticky left-0 z-10 bg-white py-1 pr-3 text-left align-middle">
                    <span className="block text-sm font-medium text-stone-900">{nombre(f.productoId)}</span>
                    <Semaforo nivel={f.nivel} />
                  </th>
                  {f.celdas.map((c, i) => {
                    const activa = seleccion?.productoId === f.productoId && seleccion.mes === c.mes;
                    const total = c.principales.length + c.corroboraciones.length;
                    return (
                      <td key={c.mes} className={`p-px ${c.mes.endsWith('-01') || i === 0 ? 'border-l border-stone-300' : ''}`}>
                        <button
                          type="button"
                          onClick={() => setSeleccion(activa ? null : { productoId: f.productoId, mes: c.mes })}
                          aria-label={`${nombre(f.productoId)}, ${mesEnTexto(c.mes)}${esParcial(i) ? ' (mes parcial)' : ''}: ${TEXTO_CELDA[c.nivel]}${total ? `, ${total} prueba(s)` : ''}`}
                          aria-pressed={activa}
                          className={`relative block h-8 w-full min-w-[18px] rounded-sm border ${ESTILO_CELDA[c.nivel]} ${
                            activa ? 'border-stone-900 ring-2 ring-stone-900' : c.nivel === 'ninguna' ? 'border-stone-200' : 'border-transparent'
                          } ${esParcial(i) ? 'opacity-80 [background-image:repeating-linear-gradient(135deg,transparent_0_4px,rgba(255,255,255,.45)_4px_6px)]' : ''}`}
                        >
                          {c.corroboraciones.length > 0 ? (
                            <span className={`absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${c.nivel === 'fuerte' ? 'bg-white' : 'bg-stone-700'}`} aria-hidden />
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                  <td className="pl-3 text-sm text-stone-700">
                    {f.operaciones}
                    {f.usoEsporadico ? <span className="ml-1 text-xs text-amber-800">(pocas)</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-stone-600">
          <span className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded-sm ${ESTILO_CELDA.fuerte}`} /> Factura fuerte</span>
          <span className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded-sm ${ESTILO_CELDA.media}`} /> Factura media</span>
          <span className="flex items-center gap-1.5"><span className={`h-3 w-3 rounded-sm ${ESTILO_CELDA.debil}`} /> Solo indicios o prueba débil (no cubre el mes)</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-stone-300 bg-white" /> Sin prueba</span>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-stone-700" /> Hay indicios que corroboran</span>
          <span>* Mes parcial: la ventana empieza o termina a mitad del mes</span>
        </div>
        <p className="mt-3 text-xs text-stone-500">
          Por producto. Rojo: ninguna prueba dentro de la ventana (riesgo de caducidad parcial, artículo 235 de la LFPPI). Ámbar:{' '}
          {asunto.config.mesesAlertaAmbar} meses seguidos o más sin factura (alerta de solidez, no requisito legal). Verde: cobertura mensual.
          El verde lo dan las facturas; los indicios solo corroboran.
        </p>
      </div>

      {seleccion && celdaSel ? (
        <div className="rounded-lg border border-stone-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-stone-900">
            {nombre(seleccion.productoId)}, {mesEnTexto(seleccion.mes)}
          </h3>
          {celdaSel.principales.length + celdaSel.corroboraciones.length === 0 ? (
            <p className="mt-2 text-sm text-stone-500">No hay pruebas en este mes para este producto.</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-100">
              {[...celdaSel.principales, ...celdaSel.corroboraciones].map((id) => {
                const p = porId.get(id);
                const c = cobertura.calificaciones[id];
                if (!p || !c) return null;
                const fuerza = fuerzaPara(c, seleccion.productoId);
                return (
                  <li key={id} className="flex flex-wrap items-center gap-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ESTILO_FUERZA[fuerza]}`}>{ETIQUETA_FUERZA[fuerza]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-stone-900">{p.descripcion}</span>
                      <span className="block text-xs text-stone-500">
                        {ETIQUETA_TIPO[p.tipo]}
                        {c.valor === 'indicio' ? ' · Indicio: corrobora, no cubre el mes' : ''}
                      </span>
                    </span>
                    <button type="button" className="text-sm font-medium text-stone-900 underline underline-offset-2" onClick={() => onVerPrueba(id)}>
                      Ver ficha
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-sm text-stone-500">Seleccione una celda para ver las pruebas de ese mes.</p>
      )}
    </div>
  );
}
