import type { ReactNode } from 'react';

export const ESTILO_CAMPO =
  'w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none focus:ring-2 focus:ring-stone-200';

export const BOTON =
  'inline-flex items-center justify-center rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50';

export const BOTON_PRINCIPAL =
  'inline-flex items-center justify-center rounded-md bg-stone-900 px-3 py-2 text-sm font-medium text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50';

export function Tarjeta({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-stone-200 bg-white p-5">
      <h2 className="text-base font-semibold text-stone-900">{titulo}</h2>
      {nota ? <p className="mt-1 text-sm text-stone-500">{nota}</p> : null}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

export function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-stone-700">{etiqueta}</span>
      {children}
      {ayuda ? <span className="mt-1 block text-xs text-stone-500">{ayuda}</span> : null}
    </label>
  );
}
