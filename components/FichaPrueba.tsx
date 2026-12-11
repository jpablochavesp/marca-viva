'use client';

import { CRITERIOS, NOTA_CRITERIOS, citaCriterio } from '@/lib/criterios.ts';
import { ETIQUETA_MARCA, ETIQUETA_TIPO, ETIQUETA_VINCULADO } from '@/lib/etiquetas.ts';
import { cuatroPreguntas } from '@/lib/preguntas.ts';
import { TIPOS_FACTURA, TIPOS_VINCULO } from '@/lib/tipos.ts';
import type { Asunto, Calificacion, DatosVinculo, EstadoMarca, HechoFechado, Prueba, TipoPrueba } from '@/lib/tipos.ts';
import { BOTON, Campo, ESTILO_CAMPO } from './ui';

const PUNTO = { si: 'bg-emerald-600', no: 'bg-red-600', duda: 'bg-amber-500' };
const TEXTO_PUNTO = { si: 'Sí', no: 'No', duda: 'Por revisar' };

interface Props {
  prueba: Prueba;
  asunto: Asunto;
  calificacion: Calificacion;
  onCambio: (p: Prueba) => void;
  onQuitar: () => void;
}

function Casilla({ marcada, onCambio, children }: { marcada: boolean; onCambio: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-sm text-stone-800">
      <input type="checkbox" className="mt-0.5 h-4 w-4 rounded border-stone-300" checked={marcada} onChange={(e) => onCambio(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function SelectorProductos({ asunto, ids, onCambio }: { asunto: Asunto; ids: string[]; onCambio: (ids: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {asunto.productos.map((prod) => (
        <label key={prod.id} className="flex items-center gap-1.5 text-sm text-stone-800">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-stone-300"
            checked={ids.includes(prod.id)}
            onChange={(e) => onCambio(e.target.checked ? [...ids, prod.id] : ids.filter((x) => x !== prod.id))}
          />
          {prod.nombre}
        </label>
      ))}
    </div>
  );
}

export function FichaPrueba({ prueba: p, asunto, calificacion: c, onCambio, onQuitar }: Props) {
  const cambiar = (parcial: Partial<Prueba>) => onCambio({ ...p, ...parcial, corregidaAMano: true });
  const esFactura = TIPOS_FACTURA.includes(p.tipo);
  const esVinculo = TIPOS_VINCULO.includes(p.tipo);
  const esInspeccion = p.tipo === 'inspeccion_ocular' || p.tipo === 'publicacion_web';
  const esFe = p.tipo === 'fe_hechos';
  const preguntas = cuatroPreguntas(p, asunto);
  const inspeccion = p.inspeccion ?? { url: '', puntos: [], fechaCaptura: null };
  const vinculo: DatosVinculo = p.vinculo ?? { vigenciaInicio: null, vigenciaFin: null, productoIds: [] };
  const hechos = p.hechos ?? [];

  const usuarioValor = p.usuario.tipo === 'vinculado' ? `v:${p.usuario.vinculadoId}` : p.usuario.tipo;
  const cambiarUsuario = (valor: string) => {
    if (valor === 'titular') cambiar({ usuario: { tipo: 'titular' } });
    else if (valor === 'tercero') cambiar({ usuario: { tipo: 'tercero', nombre: p.cfdi?.emisor.nombre ?? p.usuario.nombre, rfc: p.cfdi?.emisor.rfc ?? p.usuario.rfc } });
    else cambiar({ usuario: { tipo: 'vinculado', vinculadoId: valor.slice(2) }, sinVinculo: false });
  };

  const cambiarHecho = (i: number, parcial: Partial<HechoFechado>) =>
    cambiar({ hechos: hechos.map((h, j) => (j === i ? { ...h, ...parcial } : h)) });

  return (
    <div className="space-y-5 border-t border-stone-200 bg-stone-50 p-4">
      <div className="grid gap-3 md:grid-cols-2">
        {preguntas.map((r) => (
          <div key={r.pregunta} className="rounded-md border border-stone-200 bg-white p-3">
            <p className="flex items-center gap-2 text-sm font-medium text-stone-900">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${PUNTO[r.estado]}`} aria-hidden />
              <span className="sr-only">{TEXTO_PUNTO[r.estado]}:</span>
              {r.pregunta}
            </p>
            <p className="mt-1 text-sm text-stone-700">{r.respuesta}</p>
            <p className="mt-1 text-xs text-stone-400">{r.fundamento}</p>
          </div>
        ))}
      </div>

      {p.sugerenciaIA || p.analisisIA ? (
        <div className="rounded-md border border-violet-200 bg-violet-50 p-3 text-sm text-violet-950">
          <p className="font-semibold">Propuesta de la IA. Revísela antes de darla por buena.</p>
          {p.sugerenciaIA ? <p className="mt-1">{p.sugerenciaIA}</p> : null}
          {p.analisisIA ? <p className="mt-1">{p.analisisIA}</p> : null}
        </div>
      ) : null}

      {p.marca === 'diferencia_por_decidir' ? (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Diferencia por decidir entre el signo usado y el registrado</p>
          {p.diferenciaMarca ? <p className="mt-1">{p.diferenciaMarca}</p> : null}
          <p className="mt-1">La calificación no baja mientras no decida. ¿Cómo aparece la marca? (artículo 233 de la LFPPI)</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={BOTON} onClick={() => cambiar({ marca: 'como_registrada' })}>Como fue registrada</button>
            <button type="button" className={BOTON} onClick={() => cambiar({ marca: 'modificada_no_altera' })}>Con modificaciones que no alteran el carácter distintivo</button>
            <button type="button" className={BOTON} onClick={() => cambiar({ marca: 'modificada_altera' })}>Con modificaciones que sí lo alteran</button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-stone-900">Por qué se califica así</p>
          <ul className="list-disc space-y-1 pl-5 text-stone-700">
            {c.razones.map((r) => <li key={r}>{r}</li>)}
          </ul>
          {c.acredita.length > 0 ? (
            <p className="text-stone-600"><span className="font-medium text-stone-800">Hecho que acredita:</span> {c.acredita.join('; ').toLowerCase()}.</p>
          ) : null}
          {c.advertencias.length > 0 ? (
            <ul className="space-y-1 rounded-md bg-amber-50 p-3 text-amber-950">
              {c.advertencias.map((a) => <li key={a}>{a}</li>)}
            </ul>
          ) : null}
          {c.sugerencias.length > 0 ? (
            <ul className="space-y-1 rounded-md bg-sky-50 p-3 text-sky-950">
              {c.sugerencias.map((s) => <li key={s}>{s}</li>)}
            </ul>
          ) : null}
          {c.apoyos.length > 0 ? (
            <div className="text-xs text-stone-500">
              <p className="font-medium text-stone-600">Criterios de apoyo (orientadores, no obligatorios). {NOTA_CRITERIOS}</p>
              <ul className="mt-1 space-y-0.5">
                {c.apoyos.map((a) => <li key={a}>{CRITERIOS[a]?.tema ?? 'Criterio'}: {citaCriterio(a)}.</li>)}
              </ul>
            </div>
          ) : null}
        </div>

        {p.cfdi ? (
          <div className="text-sm">
            <p className="font-semibold text-stone-900">Datos leídos del XML (sin IA)</p>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-stone-700">
              <dt className="text-stone-500">Emisor</dt><dd>{p.cfdi.emisor.nombre} ({p.cfdi.emisor.rfc})</dd>
              <dt className="text-stone-500">Receptor</dt><dd>{p.cfdi.receptor.nombre} ({p.cfdi.receptor.rfc})</dd>
              <dt className="text-stone-500">Emisión</dt><dd>{p.cfdi.fechaHora}</dd>
              <dt className="text-stone-500">Total</dt><dd>{p.cfdi.total?.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })} {p.cfdi.moneda}</dd>
              <dt className="text-stone-500">UUID</dt><dd className="break-all font-mono text-xs">{p.cfdi.timbre?.uuid ?? 'Sin timbre fiscal digital'}</dd>
            </dl>
            <table className="mt-3 w-full text-left text-xs">
              <thead className="text-stone-500">
                <tr><th className="py-1 font-medium">Concepto</th><th className="py-1 font-medium">Cantidad</th><th className="py-1 text-right font-medium">Importe</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-stone-700">
                {p.cfdi.conceptos.map((k, i) => (
                  <tr key={i}>
                    <td className="py-1 pr-2">{k.descripcion}</td>
                    <td className="py-1 pr-2">{k.cantidad}</td>
                    <td className="py-1 text-right">{k.importe?.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>

      <div className="space-y-4 rounded-md border border-stone-200 bg-white p-4">
        <p className="text-sm font-semibold text-stone-900">Corregir a mano</p>

        {(esFactura || p.usuario.tipo !== 'titular') ? (
          <div className="space-y-2">
            {esFactura && p.timbrado !== false ? (
              <Casilla marcada={!!p.satVerificado} onCambio={(v) => cambiar({ satVerificado: v })}>Ya verifiqué este comprobante ante el SAT</Casilla>
            ) : null}
            {esFactura && p.marca === 'no_consta_xml' ? (
              <Casilla marcada={!!p.marcaEnImpresa} onCambio={(v) => cambiar({ marcaEnImpresa: v })}>La marca aparece en la representación impresa</Casilla>
            ) : null}
            {p.usuario.tipo !== 'titular' && !esVinculo ? (
              <Casilla marcada={!!p.sinVinculo} onCambio={(v) => cambiar({ sinVinculo: v })}>No hay vínculo entre quien la usó y el titular</Casilla>
            ) : null}
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-3">
          <Campo etiqueta="Tipo de prueba">
            <select className={ESTILO_CAMPO} value={p.tipo} onChange={(e) => cambiar({ tipo: e.target.value as TipoPrueba })} disabled={p.tipo === 'cfdi'}>
              {(Object.keys(ETIQUETA_TIPO) as TipoPrueba[]).map((t) => <option key={t} value={t}>{ETIQUETA_TIPO[t]}</option>)}
            </select>
          </Campo>
          {!esFe && !esInspeccion ? (
            <Campo etiqueta={esVinculo ? 'Fecha del documento' : 'Fecha del hecho'}>
              <input type="date" className={ESTILO_CAMPO} value={p.fecha ?? ''} onChange={(e) => cambiar({ fecha: e.target.value || null })} disabled={p.tipo === 'cfdi'} />
            </Campo>
          ) : null}
          {!esVinculo ? (
            <Campo etiqueta="Marca">
              <select className={ESTILO_CAMPO} value={p.marca} onChange={(e) => cambiar({ marca: e.target.value as EstadoMarca })}>
                {(Object.keys(ETIQUETA_MARCA) as EstadoMarca[])
                  .filter((m) => m !== 'no_consta_xml' || esFactura)
                  .map((m) => <option key={m} value={m}>{ETIQUETA_MARCA[m]}</option>)}
              </select>
            </Campo>
          ) : null}
          <Campo etiqueta={esVinculo ? 'A quién vincula con el titular' : 'Quién la usó'}>
            <select
              className={ESTILO_CAMPO}
              value={esVinculo ? `v:${vinculo.vinculadoId ?? ''}` : usuarioValor}
              onChange={(e) => {
                if (!esVinculo) return cambiarUsuario(e.target.value);
                const id = e.target.value.slice(2);
                const v = asunto.vinculados.find((x) => x.id === id);
                cambiar({ vinculo: { ...vinculo, vinculadoId: id || undefined, rfc: v?.rfc }, usuario: id ? { tipo: 'vinculado', vinculadoId: id } : p.usuario });
              }}
            >
              {esVinculo ? <option value="v:">Elegir…</option> : <option value="titular">El titular</option>}
              {asunto.vinculados.map((v) => <option key={v.id} value={`v:${v.id}`}>{v.nombre || 'Sin nombre'} ({ETIQUETA_VINCULADO[v.tipo]})</option>)}
              {esVinculo ? null : <option value="tercero">Un tercero</option>}
            </select>
          </Campo>
        </div>

        <Campo etiqueta="Descripción">
          <input className={ESTILO_CAMPO} value={p.descripcion} onChange={(e) => cambiar({ descripcion: e.target.value })} />
        </Campo>

        {!esFe && !esVinculo ? (
          <div>
            <p className="mb-1 text-sm font-medium text-stone-700">Producto o servicio del registro al que corresponde</p>
            <SelectorProductos asunto={asunto} ids={p.productoIds} onCambio={(ids) => cambiar({ productoIds: ids })} />
          </div>
        ) : null}

        {!esFactura && !esVinculo && !esFe ? (
          <div className="space-y-2">
            <Casilla marcada={p.fechaComprobable} onCambio={(v) => cambiar({ fechaComprobable: v })}>La fecha consta en el documento o puede comprobarse</Casilla>
            {p.tipo === 'catalogo' || p.tipo === 'publicidad' ? (
              <Casilla marcada={!!p.distribucionAcreditada} onCambio={(v) => cambiar({ distribucionAcreditada: v })}>Hay prueba, aunque sea indiciaria, de que se distribuyó</Casilla>
            ) : null}
            {p.tipo === 'fotografia' || p.tipo === 'publicidad' ? (
              <Casilla marcada={!!p.certificada} onCambio={(v) => cambiar({ certificada: v })}>Está certificada o contenida en una fe de hechos</Casilla>
            ) : null}
          </div>
        ) : null}

        {p.tipo === 'factura_pdf' ? (
          <Casilla marcada={p.timbrado !== false} onCambio={(v) => cambiar({ timbrado: v })}>Tiene timbre fiscal digital</Casilla>
        ) : null}

        {esVinculo ? (
          <div className="space-y-3">
            <div className="grid gap-4 md:grid-cols-3">
              <Campo etiqueta="Inicio de vigencia">
                <input type="date" className={ESTILO_CAMPO} value={vinculo.vigenciaInicio ?? ''} onChange={(e) => cambiar({ vinculo: { ...vinculo, vigenciaInicio: e.target.value || null } })} />
              </Campo>
              <Campo etiqueta="Fin de vigencia" ayuda="Vacío si es indefinida.">
                <input type="date" className={ESTILO_CAMPO} value={vinculo.vigenciaFin ?? ''} onChange={(e) => cambiar({ vinculo: { ...vinculo, vigenciaFin: e.target.value || null } })} />
              </Campo>
            </div>
            <div>
              <p className="mb-1 text-sm font-medium text-stone-700">Productos o servicios que ampara</p>
              <SelectorProductos
                asunto={asunto}
                ids={vinculo.productoIds === 'todos' ? asunto.productos.map((x) => x.id) : vinculo.productoIds}
                onCambio={(ids) => cambiar({ vinculo: { ...vinculo, productoIds: ids } })}
              />
            </div>
          </div>
        ) : null}

        {esInspeccion ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Campo etiqueta="URL exacta">
              <input className={ESTILO_CAMPO} value={inspeccion.url} onChange={(e) => cambiar({ inspeccion: { ...inspeccion, url: e.target.value } })} placeholder="https://" />
            </Campo>
            <Campo etiqueta="Fecha de captura visible">
              <input type="date" className={ESTILO_CAMPO} value={inspeccion.fechaCaptura ?? ''} onChange={(e) => cambiar({ fecha: e.target.value || null, inspeccion: { ...inspeccion, fechaCaptura: e.target.value || null } })} />
            </Campo>
            <div className="md:col-span-2">
              <Campo etiqueta="Puntos a inspeccionar" ayuda="Uno por renglón.">
                <textarea className={ESTILO_CAMPO} rows={3} value={inspeccion.puntos.join('\n')} onChange={(e) => cambiar({ inspeccion: { ...inspeccion, puntos: e.target.value.split('\n') } })} />
              </Campo>
            </div>
          </div>
        ) : null}

        {esFe ? (
          <div className="space-y-3">
            <p className="text-sm font-medium text-stone-700">Hechos que contiene (cuenta la fecha de cada hecho, no la del instrumento)</p>
            {hechos.map((h, i) => (
              <div key={i} className="space-y-2 rounded-md border border-stone-200 p-3">
                <div className="grid gap-3 md:grid-cols-[10rem_1fr_auto]">
                  <input type="date" className={ESTILO_CAMPO} value={h.fecha ?? ''} onChange={(e) => cambiarHecho(i, { fecha: e.target.value || null })} aria-label="Fecha del hecho" />
                  <input className={ESTILO_CAMPO} value={h.descripcion} onChange={(e) => cambiarHecho(i, { descripcion: e.target.value })} placeholder="Qué hecho consta" aria-label="Descripción del hecho" />
                  <button type="button" className={BOTON} onClick={() => cambiar({ hechos: hechos.filter((_, j) => j !== i) })}>Quitar</button>
                </div>
                <SelectorProductos asunto={asunto} ids={h.productoIds} onCambio={(ids) => cambiarHecho(i, { productoIds: ids })} />
              </div>
            ))}
            <button type="button" className={BOTON} onClick={() => cambiar({ hechos: [...hechos, { fecha: null, descripcion: '', productoIds: [] }] })}>Agregar hecho</button>
          </div>
        ) : null}

        <div className="flex justify-end">
          <button type="button" className={`${BOTON} text-red-700`} onClick={onQuitar}>Quitar esta prueba</button>
        </div>
      </div>
    </div>
  );
}
