'use client';

import { useMemo, useState } from 'react';
import { capituloEnTexto, generarCapitulo, gruposConPruebas, romano } from '@/lib/capitulo.ts';
import type { Cobertura } from '@/lib/cobertura.ts';
import type { Asunto, Prueba } from '@/lib/tipos.ts';
import { BOTON, BOTON_PRINCIPAL } from './ui';

interface Props {
  asunto: Asunto;
  pruebas: Prueba[];
  cobertura: Cobertura;
  onVerPrueba: (id: string) => void;
}

function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}

function escapar(texto: string): string {
  return texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function CapituloPruebas({ asunto, pruebas, cobertura, onVerPrueba }: Props) {
  const capitulo = useMemo(() => generarCapitulo(asunto, pruebas, cobertura), [asunto, pruebas, cobertura]);
  const [copiado, setCopiado] = useState(false);
  const texto = capituloEnTexto(capitulo);
  const base = `capitulo-de-pruebas-${(asunto.denominacion || 'marca').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  };

  const word = () => {
    const parrafos = [
      `<p style="text-align:center"><b>${escapar(capitulo.titulo)}</b></p>`,
      `<p>${escapar(capitulo.introduccion)}</p>`,
      ...gruposConPruebas(capitulo).flatMap((g) => [
        `<p><b>${romano(g.indice)}. ${escapar(g.titulo)}</b></p>`,
        ...g.pruebas.map((p) => `<p><b>${p.numero}.</b> ${escapar(p.texto)}</p>`),
      ]),
      `<p>${escapar(capitulo.cierre)}</p>`,
    ].join('\n');
    const html = `<html><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:12pt;line-height:1.5}p{text-align:justify;margin:0 0 12pt}</style></head><body>${parrafos}</body></html>`;
    descargar(`${base}.doc`, html, 'application/msword');
  };

  if (capitulo.pruebas.length === 0) {
    return <p className="text-sm text-stone-500">Todavía no hay pruebas que sirvan para armar el capítulo.</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section className="rounded-lg border border-stone-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-stone-900">Borrador del capítulo de pruebas</h2>
            <p className="text-sm text-stone-500">
              {capitulo.pruebas.length} pruebas ofrecidas. Se arma con las fichas, sin IA. Es un borrador: revíselo antes de usarlo.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={BOTON_PRINCIPAL} onClick={() => void copiar()}>
              {copiado ? 'Copiado' : 'Copiar texto'}
            </button>
            <button type="button" className={BOTON} onClick={word}>Descargar Word</button>
            <button type="button" className={BOTON} onClick={() => descargar(`${base}.txt`, texto, 'text/plain;charset=utf-8')}>Descargar texto</button>
          </div>
        </div>

        <div className="mt-5 space-y-4 font-serif text-[15px] leading-7 text-stone-900">
          <p className="text-center font-bold tracking-wide">{capitulo.titulo}</p>
          <p className="text-justify">{capitulo.introduccion}</p>
          {gruposConPruebas(capitulo).map((g) => (
            <div key={g.titulo} className="space-y-4">
              <p className="pt-2 font-bold">{romano(g.indice)}. {g.titulo}</p>
              {g.pruebas.map((p) => (
                <p key={p.id} className="text-justify">
                  <button
                    type="button"
                    className="font-bold underline decoration-stone-300 underline-offset-2 hover:decoration-stone-700"
                    title="Ver la ficha de esta prueba"
                    onClick={() => onVerPrueba(p.id)}
                  >
                    {p.numero}.
                  </button>{' '}
                  {p.texto}
                </p>
              ))}
            </div>
          ))}
          <p className="text-justify">{capitulo.cierre}</p>
        </div>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <h3 className="font-semibold">Notas para el abogado ({capitulo.notas.length})</h3>
          <p className="mt-1 text-xs">No forman parte del escrito ni se copian con él.</p>
          {capitulo.notas.length === 0 ? (
            <p className="mt-2">Sin pendientes.</p>
          ) : (
            <ul className="mt-3 max-h-[28rem] list-disc space-y-1.5 overflow-y-auto pl-5">
              {capitulo.notas.map((n) => <li key={n}>{n}</li>)}
            </ul>
          )}
        </section>
        <p className="text-xs text-stone-500">
          El borrador no califica las pruebas ni predice el resultado. La clasificación de cada medio de prueba y la redacción final
          corresponden al abogado.
        </p>
      </aside>
    </div>
  );
}
