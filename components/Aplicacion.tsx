'use client';

import { useEffect, useMemo, useState } from 'react';
import asuntoEjemplo from '@/ejemplo/asunto.json';
import archivosEjemplo from '@/ejemplo/cfdi.json';
import adicionalesEjemplo from '@/ejemplo/pruebas-adicionales.json';
import { estadoVacio, guardarEstado, leerEstado } from '@/lib/almacen.ts';
import type { Estado } from '@/lib/almacen.ts';
import { calcularCobertura } from '@/lib/cobertura.ts';
import type { Asunto, Prueba } from '@/lib/tipos.ts';
import { FormularioAsunto } from './FormularioAsunto';
import { Huecos } from './Huecos';
import { Matriz } from './Matriz';
import { Pruebas, fichasDesdeArchivos } from './Pruebas';
import { ResumenVentana, faltantes } from './ResumenVentana';
import { CapituloPruebas } from './CapituloPruebas';
import { BOTON } from './ui';

type Seccion = 'asunto' | 'pruebas' | 'matriz' | 'huecos' | 'capitulo';

const SECCIONES: { id: Seccion; texto: string; lista: boolean }[] = [
  { id: 'asunto', texto: 'Asunto', lista: true },
  { id: 'pruebas', texto: 'Pruebas', lista: true },
  { id: 'matriz', texto: 'Matriz de cobertura', lista: true },
  { id: 'huecos', texto: 'Reporte de huecos', lista: true },
  { id: 'capitulo', texto: 'Capítulo de pruebas', lista: true },
];

export function Aplicacion() {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [seccion, setSeccion] = useState<Seccion>('asunto');
  const [abierta, setAbierta] = useState<string | null>(null);
  const [sinEspacio, setSinEspacio] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  // El estado vive en el navegador: se lee después de montar para no romper la hidratación.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEstado(leerEstado());
  }, []);

  const completo = estado ? faltantes(estado.asunto).length === 0 : false;
  const cobertura = useMemo(
    () => (estado && completo ? calcularCobertura(estado.asunto, estado.pruebas) : null),
    [estado, completo],
  );

  // Cada cambio se guarda en el navegador.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (estado) setSinEspacio(!guardarEstado(estado));
  }, [estado]);

  const actualizar = (nuevo: Estado) => setEstado(nuevo);

  /** Cambios a las pruebas a partir del estado más reciente: el análisis con IA llega después. */
  const cambiarPruebas = (cambio: (previas: Prueba[]) => Prueba[]) => {
    setEstado((previo) => (previo ? { ...previo, pruebas: cambio(previo.pruebas) } : previo));
  };

  const cargarEjemplo = async () => {
    if (!estado) return;
    const hayDatos = estado.asunto.denominacion.trim() !== '' || estado.pruebas.length > 0;
    if (hayDatos && !window.confirm('Se reemplazará el asunto capturado por el asunto de ejemplo. ¿Continuar?')) return;
    setCargando(true);
    setError('');
    try {
      const asunto: Asunto = { ...(structuredClone(asuntoEjemplo) as Asunto), signo: '/ejemplo/varuma.svg' };
      const archivos = (archivosEjemplo as string[]).map((nombre) => ({
        nombre,
        tipoMime: 'text/xml',
        texto: async () => {
          const r = await fetch(`/ejemplo/cfdi/${nombre}`);
          if (!r.ok) throw new Error('no se pudo descargar el archivo de ejemplo.');
          return r.text();
        },
      }));
      const { nuevas, avisos } = await fichasDesdeArchivos(archivos, asunto, []);
      if (avisos.length > 0) throw new Error(avisos[0]);
      actualizar({ asunto, pruebas: [...nuevas, ...(structuredClone(adicionalesEjemplo) as Prueba[])] });
      setAbierta(null);
      setSeccion('matriz');
    } catch (e) {
      setError(`No se pudo cargar el ejemplo: ${e instanceof Error ? e.message : 'error desconocido'}`);
    } finally {
      setCargando(false);
    }
  };

  const borrarTodo = () => {
    if (!window.confirm('Se borrará el asunto y todas sus pruebas de este navegador. ¿Continuar?')) return;
    actualizar(estadoVacio());
    setSeccion('asunto');
  };

  const verPrueba = (id: string) => {
    setAbierta(id);
    setSeccion('pruebas');
    window.setTimeout(() => document.getElementById(`prueba-${id}`)?.scrollIntoView({ block: 'start' }), 50);
  };

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-stone-900" aria-hidden>
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 6l8 13 8-13" stroke="#fafaf9" />
                <path d="M8.5 6L12 11.5 15.5 6" stroke="#34d399" />
              </svg>
            </span>
            <div>
              <p className="text-xl font-semibold tracking-tight text-stone-900">Marca Viva</p>
              <p className="text-sm text-stone-500">Expediente de prueba de uso frente a una solicitud de caducidad</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className={BOTON} onClick={() => void cargarEjemplo()} disabled={!estado || cargando}>
              {cargando ? 'Cargando ejemplo…' : 'Cargar asunto de ejemplo'}
            </button>
            <button
              type="button"
              className="rounded-md px-3 py-2 text-sm font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-800 disabled:opacity-50"
              onClick={borrarTodo}
              disabled={!estado}
            >
              Borrar todo
            </button>
          </div>
        </div>
        <nav className="mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto px-6" aria-label="Secciones">
          {SECCIONES.map((s, i) => {
            const disponible = s.lista && (s.id === 'asunto' || completo);
            return (
              <button
                key={s.id}
                type="button"
                disabled={!disponible}
                onClick={() => setSeccion(s.id)}
                aria-current={seccion === s.id ? 'page' : undefined}
                className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${
                  seccion === s.id
                    ? 'border-stone-900 text-stone-900'
                    : 'border-transparent text-stone-500 hover:text-stone-800 disabled:text-stone-300'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${
                    seccion === s.id ? 'bg-stone-900 text-white' : 'bg-stone-200 text-stone-600'
                  }`}
                  aria-hidden
                >
                  {i + 1}
                </span>
                {s.texto}
                {s.id === 'pruebas' && estado && estado.pruebas.length > 0 ? ` (${estado.pruebas.length})` : ''}
                {s.lista ? null : <span className="sr-only"> (disponible en una etapa posterior)</span>}
              </button>
            );
          })}
        </nav>
      </header>

      <div className="border-b border-stone-200 bg-stone-100">
        <p className="mx-auto flex w-full max-w-6xl items-center gap-2 px-6 py-2 text-xs text-stone-600">
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <rect x="3" y="7" width="10" height="7" rx="1.5" />
            <path d="M5.5 7V5a2.5 2.5 0 015 0v2" />
          </svg>
          Los documentos no se guardan en ningún servidor. El asunto y sus pruebas quedan únicamente en este navegador.
        </p>
      </div>

      {sinEspacio ? (
        <p className="mx-auto mt-4 w-full max-w-6xl rounded-md bg-red-50 px-6 py-2 text-sm text-red-800">
          El navegador no pudo guardar los últimos cambios. Quite la imagen del signo o use una más ligera.
        </p>
      ) : null}
      {error ? <p className="mx-auto mt-4 w-full max-w-6xl rounded-md bg-red-50 px-6 py-2 text-sm text-red-800">{error}</p> : null}

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">
        {!estado ? (
          <p className="text-sm text-stone-500">Cargando…</p>
        ) : seccion === 'asunto' || !cobertura ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <FormularioAsunto asunto={estado.asunto} onCambio={(asunto) => actualizar({ ...estado, asunto })} />
            <ResumenVentana asunto={estado.asunto} />
          </div>
        ) : seccion === 'pruebas' ? (
          <Pruebas
            asunto={estado.asunto}
            pruebas={estado.pruebas}
            cobertura={cobertura}
            abierta={abierta}
            onAbrir={setAbierta}
            onCambio={cambiarPruebas}
          />
        ) : seccion === 'matriz' ? (
          <Matriz asunto={estado.asunto} pruebas={estado.pruebas} cobertura={cobertura} onVerPrueba={verPrueba} />
        ) : seccion === 'huecos' ? (
          <Huecos asunto={estado.asunto} pruebas={estado.pruebas} cobertura={cobertura} onVerPrueba={verPrueba} />
        ) : (
          <CapituloPruebas asunto={estado.asunto} pruebas={estado.pruebas} cobertura={cobertura} onVerPrueba={verPrueba} />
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
