'use client';

import { useEffect, useState } from 'react';
import asuntoEjemplo from '@/ejemplo/asunto.json';
import { estadoVacio, guardarEstado, leerEstado } from '@/lib/almacen.ts';
import type { Estado } from '@/lib/almacen.ts';
import type { Asunto } from '@/lib/tipos.ts';
import { FormularioAsunto } from './FormularioAsunto';
import { ResumenVentana } from './ResumenVentana';
import { BOTON } from './ui';

type Seccion = 'asunto' | 'pruebas' | 'matriz' | 'huecos' | 'capitulo';

const SECCIONES: { id: Seccion; texto: string; lista: boolean }[] = [
  { id: 'asunto', texto: 'Asunto', lista: true },
  { id: 'pruebas', texto: 'Pruebas', lista: false },
  { id: 'matriz', texto: 'Matriz de cobertura', lista: false },
  { id: 'huecos', texto: 'Reporte de huecos', lista: false },
  { id: 'capitulo', texto: 'Capítulo de pruebas', lista: false },
];

export function Aplicacion() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [seccion, setSeccion] = useState<Seccion>('asunto');
  const [sinEspacio, setSinEspacio] = useState(false);

  // El estado vive en el navegador: se lee después de montar para no romper la hidratación.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEstado(leerEstado());
  }, []);

  const actualizar = (nuevo: Estado) => {
    setEstado(nuevo);
    setSinEspacio(!guardarEstado(nuevo));
  };

  const cargarEjemplo = () => {
    if (!estado) return;
    const hayDatos = estado.asunto.denominacion.trim() !== '' || estado.pruebas.length > 0;
    if (hayDatos && !window.confirm('Se reemplazará el asunto capturado por el asunto de ejemplo. ¿Continuar?')) return;
    actualizar({
      asunto: { ...(structuredClone(asuntoEjemplo) as Asunto), signo: '/ejemplo/varuma.svg' },
      pruebas: [],
    });
  };

  const borrarTodo = () => {
    if (!window.confirm('Se borrará el asunto y todas sus pruebas de este navegador. ¿Continuar?')) return;
    actualizar(estadoVacio());
  };

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div>
            <p className="text-xl font-semibold tracking-tight text-stone-900">Marca Viva</p>
            <p className="text-sm text-stone-500">Expediente de prueba de uso frente a una solicitud de caducidad</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={BOTON} onClick={cargarEjemplo} disabled={!estado}>
              Cargar asunto de ejemplo
            </button>
            <button type="button" className={BOTON} onClick={borrarTodo} disabled={!estado}>
              Borrar todo
            </button>
          </div>
        </div>
        <nav className="mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto px-6" aria-label="Secciones">
          {SECCIONES.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={!s.lista}
              onClick={() => setSeccion(s.id)}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
                seccion === s.id
                  ? 'border-stone-900 text-stone-900'
                  : 'border-transparent text-stone-500 hover:text-stone-800 disabled:text-stone-300'
              }`}
            >
              {s.texto}
              {s.lista ? null : <span className="sr-only"> (disponible en una etapa posterior)</span>}
            </button>
          ))}
        </nav>
      </header>

      <div className="border-b border-stone-200 bg-stone-100">
        <p className="mx-auto w-full max-w-6xl px-6 py-2 text-xs text-stone-600">
          Los documentos no se guardan en ningún servidor. El asunto y sus pruebas quedan únicamente en este navegador.
        </p>
      </div>

      {sinEspacio ? (
        <p className="mx-auto mt-4 w-full max-w-6xl rounded-md bg-red-50 px-6 py-2 text-sm text-red-800">
          El navegador no pudo guardar los últimos cambios. Quite la imagen del signo o use una más ligera.
        </p>
      ) : null}

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">
        {!estado ? (
          <p className="text-sm text-stone-500">Cargando…</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <FormularioAsunto asunto={estado.asunto} onCambio={(asunto) => actualizar({ ...estado, asunto })} />
            <ResumenVentana asunto={estado.asunto} />
          </div>
        )}
      </main>

      <footer className="border-t border-stone-200 bg-white">
        <p className="mx-auto w-full max-w-6xl px-6 py-3 text-xs text-stone-500">
          Marca Viva ordena, clasifica y detecta huecos. No predice el resultado: la valoración de la prueba corresponde al
          IMPI.
        </p>
      </footer>
    </div>
  );
}
