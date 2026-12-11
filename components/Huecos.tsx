'use client';

import type { ReactNode } from 'react';
import { AVISO_MARCA_NO_CONSTA } from '@/lib/calificacion.ts';
import type { Cobertura } from '@/lib/cobertura.ts';
import { NOTA_CRITERIOS, citaCriterio } from '@/lib/criterios.ts';
import type { Asunto, Prueba } from '@/lib/tipos.ts';
import { fechaEnTexto, mesEnTexto, reglamentoAplicable } from '@/lib/ventana.ts';
import { Semaforo } from './Matriz';

interface Props {
  asunto: Asunto;
  pruebas: Prueba[];
  cobertura: Cobertura;
  onVerPrueba: (id: string) => void;
}

function Bloque({ titulo, cuenta, tono, children }: { titulo: string; cuenta: number; tono: 'rojo' | 'ambar' | 'neutro'; children: ReactNode }) {
  const borde = tono === 'rojo' ? 'border-l-red-600' : tono === 'ambar' ? 'border-l-amber-500' : 'border-l-stone-400';
  return (
    <section className={`rounded-lg border border-l-4 border-stone-200 bg-white p-5 ${borde}`}>
      <h3 className="text-base font-semibold text-stone-900">
        {titulo} <span className="font-normal text-stone-500">({cuenta})</span>
      </h3>
      <div className="mt-3 space-y-3 text-sm text-stone-700">{children}</div>
    </section>
  );
}

export function Huecos({ asunto, pruebas, cobertura, onVerPrueba }: Props) {
  const { filas, calificaciones, ventana } = cobertura;
  const nombre = (id: string) => asunto.productos.find((p) => p.id === id)?.nombre ?? id;
  const porId = new Map(pruebas.map((p) => [p.id, p]));
  const reglamento = reglamentoAplicable(asunto.fechaSolicitud, asunto.config.fechaVigorReglamento, asunto.config.fechaVigorReglamentoConfirmada);

  const enlace = (id: string) => {
    const p = porId.get(id);
    if (!p) return null;
    return (
      <li key={id}>
        <button type="button" className="text-left underline decoration-stone-300 underline-offset-2 hover:decoration-stone-700" onClick={() => onVerPrueba(id)}>
          {p.descripcion}
        </button>
        {p.fecha ? <span className="text-stone-500"> ({fechaEnTexto(p.fecha)})</span> : null}
      </li>
    );
  };

  const rojos = filas.filter((f) => f.nivel === 'rojo');
  const sinNada = rojos.filter((f) => !f.soloSinFecha);
  const soloSinFecha = rojos.filter((f) => f.soloSinFecha);
  const ambar = filas.filter((f) => f.nivel === 'ambar');
  const verdes = filas.filter((f) => f.nivel === 'verde');
  const esporadicos = filas.filter((f) => f.usoEsporadico);
  const soloIndicios = filas.filter((f) => f.soloIndicios);
  const satPendiente = pruebas.filter((p) => calificaciones[p.id]?.advertencias.includes('Verificación ante el SAT pendiente.') && calificaciones[p.id]?.fuerza !== 'no_sirve');
  const marcaNoConsta = pruebas.filter((p) => calificaciones[p.id]?.advertencias.includes(AVISO_MARCA_NO_CONSTA));
  const sinFecha = [...new Set(filas.flatMap((f) => f.sinFecha))];

  if (pruebas.length === 0) {
    return <p className="text-sm text-stone-500">Cargue pruebas para generar el reporte de huecos.</p>;
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-stone-200 bg-white p-5">
        <h2 className="text-base font-semibold text-stone-900">Reporte de huecos</h2>
        <p className="mt-1 text-sm text-stone-600">
          Ventana del {fechaEnTexto(ventana.inicio)} al {fechaEnTexto(ventana.fin)}. {filas.length} productos o servicios: {rojos.length} en rojo,{' '}
          {ambar.length} en ámbar y {verdes.length} en verde.
        </p>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {filas.map((f) => (
            <li key={f.productoId} className="flex items-center gap-2">
              <Semaforo nivel={f.nivel} /> {nombre(f.productoId)}
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-2 rounded-md bg-stone-50 p-3 text-sm text-stone-700">
          <p>
            El IMPI ha resuelto que no se exige uso continuo e ininterrumpido y que basta acreditarlo en un lapso dentro de los tres años.
            {reglamento.soloPorNumero
              ? ` Aun así, el ${reglamento.articulo} del ${reglamento.ordenamiento} exige el uso en la cantidad y del modo que corresponde a los usos y costumbres en el comercio, por lo que conviene la cobertura más completa posible.`
              : ` Aun así, el ${reglamento.articulo} del ${reglamento.ordenamiento} pide operaciones en número relevante, no esporádicas ni aparentes, por lo que conviene la cobertura más completa posible.`}
          </p>
          <p>
            La carga de probar el uso corresponde al titular de la marca (apoyo: {citaCriterio('2014361')}). Solo el rojo es riesgo legal directo; el
            ámbar es alerta de solidez.
          </p>
          <p className="text-xs text-stone-500">Esta herramienta ordena y detecta huecos. No predice el resultado: la valoración de la prueba corresponde al IMPI.</p>
        </div>
      </section>

      {sinNada.length > 0 ? (
        <Bloque titulo="Productos sin ninguna prueba" cuenta={sinNada.length} tono="rojo">
          <p>Riesgo de caducidad parcial respecto de estos productos o servicios (artículo 235 de la LFPPI).</p>
          <ul className="list-disc pl-5">
            {sinNada.map((f) => <li key={f.productoId}><strong className="font-semibold text-stone-900">{nombre(f.productoId)}</strong>: no hay ninguna prueba dentro de la ventana.</li>)}
          </ul>
          <p>Qué pedir al cliente: facturas de venta de estos productos dentro de la ventana, o los elementos que acrediten una causa justificada de la falta de uso.</p>
        </Bloque>
      ) : null}

      {soloSinFecha.length > 0 ? (
        <Bloque titulo="Productos que solo tienen pruebas sin fecha" cuenta={soloSinFecha.length} tono="rojo">
          <p>Hay pruebas, pero ninguna puede ubicarse dentro de la ventana. Lo que falta es fecharlas o certificarlas.</p>
          {soloSinFecha.map((f) => (
            <div key={f.productoId}>
              <p className="font-semibold text-stone-900">{nombre(f.productoId)}</p>
              <ul className="list-disc pl-5">{f.sinFecha.map(enlace)}</ul>
            </div>
          ))}
        </Bloque>
      ) : null}

      {ambar.length > 0 ? (
        <Bloque titulo="Periodos largos sin factura" cuenta={ambar.reduce((n, f) => n + f.rachasSinFactura.length, 0)} tono="ambar">
          <p>Periodos de {asunto.config.mesesAlertaAmbar} meses seguidos o más sin factura. Es alerta de solidez, no requisito legal.</p>
          {ambar.map((f) => (
            <div key={f.productoId}>
              <p className="font-semibold text-stone-900">{nombre(f.productoId)}</p>
              <ul className="list-disc pl-5">
                {f.rachasSinFactura.map((r) => {
                  const corroboran = f.celdas.filter((c) => c.mes >= r.desde && c.mes <= r.hasta && c.corroboraciones.length > 0).length;
                  return (
                    <li key={r.desde}>
                      De {mesEnTexto(r.desde)} a {mesEnTexto(r.hasta)}: {r.meses} meses.
                      {corroboran > 0 ? ` Hay indicios en ${corroboran} de esos meses, pero no sustituyen a las facturas.` : ''}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </Bloque>
      ) : null}

      {esporadicos.length > 0 ? (
        <Bloque titulo="Uso que puede verse esporádico" cuenta={esporadicos.length} tono="ambar">
          <p>
            Menos de {asunto.config.minimoOperaciones} operaciones en toda la ventana. Valore si el número es relevante para el tipo de producto
            (apoyo: {citaCriterio('2023270')}. {NOTA_CRITERIOS})
          </p>
          <ul className="list-disc pl-5">
            {esporadicos.map((f) => <li key={f.productoId}><strong className="font-semibold text-stone-900">{nombre(f.productoId)}</strong>: {f.operaciones} {f.operaciones === 1 ? 'operación' : 'operaciones'}.</li>)}
          </ul>
        </Bloque>
      ) : null}

      {soloIndicios.length > 0 ? (
        <Bloque titulo="Productos que solo tienen indicios" cuenta={soloIndicios.length} tono="ambar">
          <p>Los indicios corroboran cuando el producto ya tiene facturas en la ventana. Aquí no hay factura que corroborar.</p>
          <ul className="list-disc pl-5">{soloIndicios.map((f) => <li key={f.productoId}>{nombre(f.productoId)}</li>)}</ul>
        </Bloque>
      ) : null}

      {cobertura.vinculosPorAcreditar.length > 0 ? (
        <Bloque titulo="Vínculos por acreditar" cuenta={cobertura.vinculosPorAcreditar.length} tono="ambar">
          <p>
            Facturas emitidas por alguien distinto del titular cuyos conceptos no están cubiertos por un contrato o acta. Se quedan en media hasta
            que se agregue la prueba del vínculo (apoyo: {citaCriterio('2008332')}; {citaCriterio('2007757')}. {NOTA_CRITERIOS})
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {cobertura.vinculosPorAcreditar.map((id) => {
              const p = porId.get(id);
              const c = calificaciones[id];
              if (!p || !c) return null;
              return (
                <li key={id}>
                  <button type="button" className="text-left underline decoration-stone-300 underline-offset-2 hover:decoration-stone-700" onClick={() => onVerPrueba(id)}>
                    {p.descripcion}
                  </button>
                  {p.fecha ? <span className="text-stone-500"> ({fechaEnTexto(p.fecha)})</span> : null}: falta respecto de{' '}
                  {c.productosPorAcreditar.map(nombre).join(', ').toLowerCase()}.
                </li>
              );
            })}
          </ul>
        </Bloque>
      ) : null}

      {cobertura.diferenciasPorDecidir.length > 0 ? (
        <Bloque titulo="Diferencias de marca por decidir" cuenta={cobertura.diferenciasPorDecidir.length} tono="ambar">
          <p>
            Se detectó una diferencia entre el signo usado y el registrado. La calificación no baja hasta que decida en la ficha si la marca
            aparece como fue registrada, con modificaciones que no alteran su carácter distintivo o con modificaciones que sí lo alteran
            (artículo 233 de la LFPPI).
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {cobertura.diferenciasPorDecidir.map((id) => {
              const p = porId.get(id);
              if (!p) return null;
              return (
                <li key={id}>
                  <button type="button" className="text-left underline decoration-stone-300 underline-offset-2 hover:decoration-stone-700" onClick={() => onVerPrueba(id)}>
                    {p.descripcion}
                  </button>
                  {p.diferenciaMarca ? <span className="text-stone-600">: {p.diferenciaMarca}</span> : null}
                </li>
              );
            })}
          </ul>
        </Bloque>
      ) : null}

      {cobertura.fueraDePeriodo.length > 0 ? (
        <Bloque titulo="Pruebas fuera de periodo" cuenta={cobertura.fueraDePeriodo.length} tono="neutro">
          <p>Su fecha queda fuera de la ventana. El IMPI no las valora y no cuentan para la matriz.</p>
          <ul className="list-disc pl-5">{cobertura.fueraDePeriodo.map(enlace)}</ul>
        </Bloque>
      ) : null}

      {cobertura.noSirven.length > 0 ? (
        <Bloque titulo="Pruebas que no sirven por otra razón" cuenta={cobertura.noSirven.length} tono="neutro">
          <p>No corresponden a un producto del registro, o se confirmó que la marca no aparece.</p>
          <ul className="list-disc pl-5">{cobertura.noSirven.map(enlace)}</ul>
        </Bloque>
      ) : null}

      {satPendiente.length + marcaNoConsta.length + sinFecha.length > 0 ? (
        <Bloque titulo="Pendientes de revisión" cuenta={satPendiente.length + marcaNoConsta.length + sinFecha.length} tono="neutro">
          {marcaNoConsta.length > 0 ? (
            <div>
              <p>La marca no consta en el XML. Confirme que aparece en la factura impresa y marque la casilla en la ficha:</p>
              <ul className="list-disc pl-5">{marcaNoConsta.map((p) => enlace(p.id))}</ul>
            </div>
          ) : null}
          {sinFecha.length > 0 ? (
            <div>
              <p>Pruebas sin fecha, que no pueden ubicarse en la matriz. Conviene fecharlas, certificarlas o incluirlas en una fe de hechos:</p>
              <ul className="list-disc pl-5">{sinFecha.map(enlace)}</ul>
            </div>
          ) : null}
          {satPendiente.length > 0 ? <p>{satPendiente.length} facturas tienen pendiente la verificación ante el SAT.</p> : null}
        </Bloque>
      ) : null}
    </div>
  );
}
