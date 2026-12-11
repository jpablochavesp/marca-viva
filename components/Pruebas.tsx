'use client';

import { useEffect, useRef, useState } from 'react';
import { nuevoId } from '@/lib/almacen.ts';
import { fechaEfectiva } from '@/lib/calificacion.ts';
import { fichaDesdeCfdi } from '@/lib/cfdi.ts';
import { analizarArchivo, aplicarAnalisis, cfdiCorrespondiente, esAnalizable, relacionarConceptosConIA } from '@/lib/ia.ts';
import type { Cobertura } from '@/lib/cobertura.ts';
import { ESTILO_FUERZA, ETIQUETA_FUERZA, ETIQUETA_TIPO } from '@/lib/etiquetas.ts';
import type { Asunto, Prueba } from '@/lib/tipos.ts';
import { fechaEnTexto } from '@/lib/ventana.ts';
import { FichaPrueba } from './FichaPrueba';
import { BOTON, BOTON_PRINCIPAL } from './ui';

interface Props {
  asunto: Asunto;
  pruebas: Prueba[];
  cobertura: Cobertura;
  abierta: string | null;
  onAbrir: (id: string | null) => void;
  onCambio: (cambio: (previas: Prueba[]) => Prueba[]) => void;
}

/** Convierte archivos en fichas. Los XML se leen de forma determinista; lo demás queda por capturar. */
export async function fichasDesdeArchivos(
  archivos: { nombre: string; tipoMime: string; texto: () => Promise<string> }[],
  asunto: Asunto,
  existentes: Prueba[],
): Promise<{ nuevas: Prueba[]; avisos: string[] }> {
  const nuevas: Prueba[] = [];
  const avisos: string[] = [];
  const uuids = new Set(existentes.map((p) => p.cfdi?.timbre?.uuid).filter(Boolean));
  for (const a of archivos) {
    const esXml = /\.xml$/i.test(a.nombre) || a.tipoMime.includes('xml');
    if (esXml) {
      try {
        const ficha = fichaDesdeCfdi(await a.texto(), a.nombre, asunto, nuevoId('pr'));
        const uuid = ficha.cfdi?.timbre?.uuid;
        if (uuid && uuids.has(uuid)) {
          avisos.push(`${a.nombre}: ya estaba cargado (mismo UUID). Se omitió.`);
          continue;
        }
        if (uuid) uuids.add(uuid);
        nuevas.push(ficha);
      } catch (e) {
        avisos.push(`${a.nombre}: ${e instanceof Error ? e.message : 'no se pudo leer.'}`);
      }
    } else {
      nuevas.push({
        id: nuevoId('pr'),
        tipo: a.tipoMime.startsWith('image/') ? 'fotografia' : 'otro',
        archivo: a.nombre,
        descripcion: a.nombre,
        fecha: null,
        fechaComprobable: false,
        productoIds: [],
        marca: 'sin_determinar',
        usuario: { tipo: 'titular' },
      });
    }
  }
  return { nuevas, avisos };
}

export function Pruebas({ asunto, pruebas, cobertura, abierta, onAbrir, onCambio }: Props) {
  const [avisos, setAvisos] = useState<string[]>([]);
  const [arrastrando, setArrastrando] = useState(false);

  const [analizando, setAnalizando] = useState<string[]>([]);
  const avisar = (texto: string) => setAvisos((previos) => [...previos, texto]);
  // Las pruebas más recientes, para cuando la respuesta de la IA llega después.
  const recientes = useRef(pruebas);
  useEffect(() => {
    recientes.current = pruebas;
  }, [pruebas]);

  /** La IA relaciona los conceptos de CFDI que la coincidencia de texto no pudo ubicar. */
  const relacionarPendientes = async (fichas: Prueba[]) => {
    const pendientes = fichas.flatMap((p) =>
      (p.relaciones ?? []).filter((r) => r.productoId === null).map((r) => ({ id: p.id, indice: r.indice, texto: p.cfdi?.conceptos[r.indice]?.descripcion ?? '' })),
    );
    if (pendientes.length === 0) return;
    const ids = [...new Set(pendientes.map((x) => x.id))];
    setAnalizando((previos) => [...previos, ...ids]);
    try {
      const relaciones = await relacionarConceptosConIA(pendientes.slice(0, 60).map((x) => x.texto), asunto);
      onCambio((previas) =>
        previas.map((p) => {
          if (!ids.includes(p.id) || p.corregidaAMano) return p;
          let cambio = false;
          const notas: string[] = [];
          const nuevas = (p.relaciones ?? []).map((r) => {
            const k = pendientes.findIndex((x) => x.id === p.id && x.indice === r.indice);
            const ia = relaciones.find((x) => x.indice === k);
            if (k === -1 || !ia || !ia.productoId) return r;
            cambio = true;
            notas.push(`"${pendientes[k].texto}" corresponde a ${asunto.productos.find((x) => x.id === ia.productoId)?.nombre ?? ia.productoId}.`);
            return { ...r, productoId: ia.productoId, mencionaMarca: r.mencionaMarca || ia.mencionaMarca };
          });
          if (!cambio) return p;
          const productoIds = [...new Set(nuevas.map((r) => r.productoId).filter((x): x is string => x !== null))];
          return { ...p, relaciones: nuevas, productoIds, analisisIA: `La IA relacionó conceptos que el texto no permitía ubicar: ${notas.join(' ')}` };
        }),
      );
    } catch (e) {
      avisar(`No se pudieron relacionar conceptos con IA: ${e instanceof Error ? e.message : 'error'}. Puede asignarlos a mano en la ficha.`);
    } finally {
      setAnalizando((previos) => previos.filter((x) => !ids.includes(x)));
    }
  };

  /** La IA describe cada imagen o PDF y propone los datos de su ficha. */
  const analizar = async (id: string, archivo: File) => {
    setAnalizando((previos) => [...previos, id]);
    try {
      const a = await analizarArchivo(archivo, asunto);
      const cfdi = a.tipo === 'factura_pdf' ? cfdiCorrespondiente(a, recientes.current) : undefined;
      onCambio((previas) => {
        if (cfdi) {
          const sugerencia = a.marca === 'no_aparece'
            ? `La IA revisó la representación impresa "${archivo.name}" y no encontró la marca: ${a.explicacionMarca}`
            : `La IA revisó la representación impresa "${archivo.name}": ${a.explicacionMarca} Si usted confirma que la marca aparece, marque la casilla "La marca aparece en la representación impresa".`;
          return previas
            .filter((p) => p.id !== id)
            .map((p) => (p.id === cfdi.id ? { ...p, impresa: archivo.name, sugerenciaIA: sugerencia } : p));
        }
        return previas.map((p) => (p.id === id ? aplicarAnalisis(p, a, asunto) : p));
      });
      if (cfdi) avisar(`${archivo.name} es la representación impresa de una factura ya cargada. Se vinculó a su ficha en lugar de contarla dos veces: ${cfdi.descripcion}.`);
    } catch (e) {
      avisar(`${archivo.name}: ${e instanceof Error ? e.message : 'no se pudo analizar con IA'}. Quedó como ficha por capturar a mano.`);
    } finally {
      setAnalizando((previos) => previos.filter((x) => x !== id));
    }
  };

  const recibir = async (lista: FileList | null) => {
    if (!lista || lista.length === 0) return;
    const originales = Array.from(lista);
    const archivos = originales.map((f) => ({ nombre: f.name, tipoMime: f.type, texto: () => f.text() }));
    const { nuevas, avisos: a } = await fichasDesdeArchivos(archivos, asunto, pruebas);
    setAvisos(a);
    onCambio((previas) => [...previas, ...nuevas]);
    void relacionarPendientes(nuevas.filter((p) => p.tipo === 'cfdi'));
    // De dos en dos, para no saturar el servicio.
    const cola = nuevas
      .filter((p) => p.tipo !== 'cfdi')
      .map((p) => ({ id: p.id, archivo: originales.find((f) => f.name === p.archivo) }))
      .filter((x): x is { id: string; archivo: File } => !!x.archivo && esAnalizable(x.archivo))
      .filter((x) => {
        // Las imágenes se reducen antes de enviarse; el tope aplica a los PDF.
        if (x.archivo.type.startsWith('image/') || x.archivo.size <= 3_000_000) return true;
        avisar(`${x.archivo.name}: pesa más de 3 MB y no se envió a la IA. Quedó como ficha por capturar a mano.`);
        return false;
      });
    const trabajar = async () => {
      for (let siguiente = cola.shift(); siguiente; siguiente = cola.shift()) await analizar(siguiente.id, siguiente.archivo);
    };
    void Promise.all([trabajar(), trabajar()]);
  };

  const agregarAMano = () => {
    const p: Prueba = {
      id: nuevoId('pr'),
      tipo: 'otro',
      descripcion: 'Prueba capturada a mano',
      fecha: null,
      fechaComprobable: false,
      productoIds: [],
      marca: 'sin_determinar',
      usuario: { tipo: 'titular' },
    };
    onCambio((previas) => [...previas, p]);
    onAbrir(p.id);
  };

  const ordenadas = [...pruebas].sort((a, b) => (fechaEfectiva(a) ?? '9999').localeCompare(fechaEfectiva(b) ?? '9999'));
  const conteo = { fuerte: 0, media: 0, debil: 0, no_sirve: 0, no_aplica: 0 };
  for (const p of pruebas) conteo[cobertura.calificaciones[p.id]?.fuerza ?? 'no_sirve'] += 1;

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastrando(false);
          void recibir(e.dataTransfer.files);
        }}
        className={`rounded-lg border-2 border-dashed p-6 text-center ${arrastrando ? 'border-stone-600 bg-stone-100' : 'border-stone-300 bg-white'}`}
      >
        <p className="text-sm font-medium text-stone-900">Arrastre aquí la carpeta de pruebas o elija los archivos</p>
        <p className="mt-1 text-sm text-stone-500">
          Los CFDI en XML se leen al instante, sin IA y sin salir de este navegador. Las imágenes y los PDF se envían al servicio de IA solo
          para describirlos; no se guardan en ningún servidor.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <label className={`${BOTON_PRINCIPAL} cursor-pointer`}>
            Elegir archivos
            <input type="file" multiple accept=".xml,.pdf,image/*" className="sr-only" onChange={(e) => { void recibir(e.target.files); e.target.value = ''; }} />
          </label>
          <button type="button" className={BOTON} onClick={agregarAMano}>Agregar prueba a mano</button>
        </div>
        <p className="mt-4 text-xs text-stone-500">
          Archivos ficticios para probar la IA:{' '}
          <a className="underline" href="/ejemplo/archivos/factura-impresa-VAR-0011.pdf" download>factura impresa (PDF)</a>,{' '}
          <a className="underline" href="/ejemplo/archivos/publicacion-gorra-2025-09-09.png" download>publicación con fecha</a> y{' '}
          <a className="underline" href="/ejemplo/archivos/foto-calcetines-sin-fecha.png" download>foto sin fecha</a>.
        </p>
      </div>

      {avisos.length > 0 ? (
        <ul className="space-y-1 rounded-md bg-amber-50 p-3 text-sm text-amber-950">
          {avisos.map((a) => <li key={a}>{a}</li>)}
        </ul>
      ) : null}

      {pruebas.length === 0 ? (
        <p className="text-sm text-stone-500">Todavía no hay pruebas. Puede usar el botón “Cargar asunto de ejemplo” para ver un asunto completo.</p>
      ) : (
        <>
          <p className="text-sm text-stone-600">
            {pruebas.length} pruebas: {conteo.fuerte} fuertes, {conteo.media} medias, {conteo.debil} débiles, {conteo.no_sirve} que no sirven
            {conteo.no_aplica > 0 ? ` y ${conteo.no_aplica} de vínculo` : ''}. Seleccione una para ver su ficha y corregirla.
          </p>
          <ul className="overflow-hidden rounded-lg border border-stone-200 bg-white">
            {ordenadas.map((p) => {
              const c = cobertura.calificaciones[p.id];
              if (!c) return null;
              const fecha = fechaEfectiva(p);
              const productos = (p.tipo === 'fe_hechos' ? [...new Set((p.hechos ?? []).flatMap((h) => h.productoIds))] : p.productoIds)
                .map((id) => asunto.productos.find((x) => x.id === id)?.nombre ?? id)
                .join(', ');
              const estaAbierta = abierta === p.id;
              return (
                <li key={p.id} id={`prueba-${p.id}`} className="border-b border-stone-100 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onAbrir(estaAbierta ? null : p.id)}
                    aria-expanded={estaAbierta}
                    className="grid w-full grid-cols-[5.5rem_1fr] items-center gap-3 px-4 py-3 text-left hover:bg-stone-50 md:grid-cols-[5.5rem_9rem_1fr_12rem]"
                  >
                    <span className={`rounded-full px-2 py-0.5 text-center text-xs font-semibold ${ESTILO_FUERZA[c.fuerza]}`}>
                      {analizando.includes(p.id) ? 'IA…' : c.fueraDePeriodo ? 'Fuera' : ETIQUETA_FUERZA[c.fuerza]}
                    </span>
                    <span className="hidden text-sm text-stone-600 md:block">{fecha ? fechaEnTexto(fecha) : 'Sin fecha'}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-stone-900">{p.descripcion}</span>
                      <span className="block truncate text-xs text-stone-500">
                        {ETIQUETA_TIPO[p.tipo]}
                        {analizando.includes(p.id) ? ' · La IA la está analizando' : ''}
                        {p.sugerenciaIA ? ' · La IA propone marcar una casilla' : ''}
                        {p.marca === 'diferencia_por_decidir' ? ' · Diferencia de marca por decidir' : ''}
                        {c.fueraDePeriodo ? ' · Fuera de periodo, el IMPI no la valora' : ''}
                        {c.vinculoPorAcreditar ? ' · Vínculo por acreditar' : ''}
                        {c.advertencias.some((a) => a.startsWith('La marca no consta')) ? ' · La marca no consta en el XML' : ''}
                      </span>
                    </span>
                    <span className="hidden truncate text-sm text-stone-600 md:block">{productos || '—'}</span>
                  </button>
                  {estaAbierta ? (
                    <FichaPrueba
                      prueba={p}
                      asunto={asunto}
                      calificacion={c}
                      onCambio={(nueva) => onCambio((previas) => previas.map((x) => (x.id === nueva.id ? nueva : x)))}
                      onQuitar={() => {
                        onAbrir(null);
                        onCambio((previas) => previas.filter((x) => x.id !== p.id));
                      }}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
