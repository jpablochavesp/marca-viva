'use client';

import { useState } from 'react';
import { nuevoId } from '@/lib/almacen.ts';
import type { Asunto, Producto, TipoVinculado, Vinculado } from '@/lib/tipos.ts';
import { BOTON, Campo, ESTILO_CAMPO, Tarjeta } from './ui';

const TIPOS_MARCA: { valor: Asunto['tipoMarca']; texto: string }[] = [
  { valor: 'nominativa', texto: 'Nominativa' },
  { valor: 'mixta', texto: 'Mixta (denominación y diseño)' },
  { valor: 'innominada', texto: 'Innominada (solo diseño)' },
  { valor: 'tridimensional', texto: 'Tridimensional' },
  { valor: 'otra', texto: 'Otra' },
];

const TIPOS_VINCULADO: { valor: TipoVinculado; texto: string }[] = [
  { valor: 'licenciatario', texto: 'Licenciatario' },
  { valor: 'distribuidor', texto: 'Distribuidor' },
  { valor: 'socio', texto: 'Socio del titular' },
  { valor: 'otro', texto: 'Otro vínculo' },
];

const LIMITE_IMAGEN = 1_500_000;

interface Props {
  asunto: Asunto;
  onCambio: (asunto: Asunto) => void;
}

export function FormularioAsunto({ asunto, onCambio }: Props) {
  const [nuevoProducto, setNuevoProducto] = useState('');
  const [errorImagen, setErrorImagen] = useState('');

  const cambiar = (parcial: Partial<Asunto>) => onCambio({ ...asunto, ...parcial });

  const agregarProductos = () => {
    const nombres = nuevoProducto
      .split(/[;\n]/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (nombres.length === 0) return;
    const nuevos: Producto[] = nombres.map((nombre) => ({ id: nuevoId('prod'), nombre }));
    cambiar({ productos: [...asunto.productos, ...nuevos] });
    setNuevoProducto('');
  };

  const cambiarProducto = (id: string, parcial: Partial<Producto>) =>
    cambiar({ productos: asunto.productos.map((p) => (p.id === id ? { ...p, ...parcial } : p)) });

  const cambiarVinculado = (id: string, parcial: Partial<Vinculado>) =>
    cambiar({ vinculados: asunto.vinculados.map((v) => (v.id === id ? { ...v, ...parcial } : v)) });

  const cargarImagen = (archivo: File | undefined) => {
    setErrorImagen('');
    if (!archivo) return;
    if (archivo.size > LIMITE_IMAGEN) {
      setErrorImagen('La imagen pesa más de 1.5 MB. Use una versión más ligera.');
      return;
    }
    const lector = new FileReader();
    lector.onload = () => cambiar({ signo: String(lector.result) });
    lector.readAsDataURL(archivo);
  };

  const pideSigno = asunto.tipoMarca !== 'nominativa';

  return (
    <div className="space-y-5">
      <Tarjeta titulo="Marca">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Denominación">
            <input
              className={ESTILO_CAMPO}
              value={asunto.denominacion}
              onChange={(e) => cambiar({ denominacion: e.target.value })}
              placeholder="Como aparece en el título de registro"
            />
          </Campo>
          <Campo etiqueta="Tipo de marca">
            <select
              className={ESTILO_CAMPO}
              value={asunto.tipoMarca}
              onChange={(e) => cambiar({ tipoMarca: e.target.value as Asunto['tipoMarca'] })}
            >
              {TIPOS_MARCA.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.texto}
                </option>
              ))}
            </select>
          </Campo>
          <Campo etiqueta="Clase">
            <input
              className={ESTILO_CAMPO}
              value={asunto.clase}
              onChange={(e) => cambiar({ clase: e.target.value })}
              placeholder="Ejemplo: 25"
              inputMode="numeric"
            />
          </Campo>
        </div>
        {pideSigno ? (
          <div className="flex flex-wrap items-start gap-4">
            {asunto.signo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={asunto.signo}
                alt="Signo registrado"
                className="h-28 w-44 rounded-md border border-stone-200 bg-white object-contain"
              />
            ) : (
              <div className="flex h-28 w-44 items-center justify-center rounded-md border border-dashed border-stone-300 text-xs text-stone-400">
                Sin imagen del signo
              </div>
            )}
            <div className="space-y-2">
              <Campo etiqueta="Imagen del signo registrado" ayuda="Sirve para comparar la marca que aparece en las pruebas (artículo 233 de la LFPPI).">
                <input
                  type="file"
                  accept="image/*"
                  className="block text-sm text-stone-600 file:mr-3 file:rounded-md file:border file:border-stone-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium"
                  onChange={(e) => cargarImagen(e.target.files?.[0])}
                />
              </Campo>
              {asunto.signo ? (
                <button type="button" className={BOTON} onClick={() => cambiar({ signo: undefined })}>
                  Quitar imagen
                </button>
              ) : null}
              {errorImagen ? <p className="text-sm text-red-700">{errorImagen}</p> : null}
            </div>
          </div>
        ) : null}
      </Tarjeta>

      <Tarjeta
        titulo="Productos o servicios del registro"
        nota="Capture cada uno como aparece en el título. La caducidad puede ser parcial respecto de los que no se acrediten (artículo 235 de la LFPPI)."
      >
        <div className="flex gap-2">
          <input
            className={ESTILO_CAMPO}
            value={nuevoProducto}
            onChange={(e) => setNuevoProducto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                agregarProductos();
              }
            }}
            placeholder="Producto o servicio. Para capturar varios, sepárelos con punto y coma"
            aria-label="Nuevo producto o servicio"
          />
          <button type="button" className={BOTON} onClick={agregarProductos}>
            Agregar
          </button>
        </div>
        {asunto.productos.length === 0 ? (
          <p className="text-sm text-stone-500">Todavía no hay productos o servicios.</p>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-md border border-stone-200">
            {asunto.productos.map((p) => (
              <li key={p.id} className="grid gap-2 p-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-center">
                <input
                  className={ESTILO_CAMPO}
                  value={p.nombre}
                  onChange={(e) => cambiarProducto(p.id, { nombre: e.target.value })}
                  aria-label="Nombre del producto o servicio"
                />
                <input
                  className={ESTILO_CAMPO}
                  value={(p.palabrasClave ?? []).join(', ')}
                  onChange={(e) =>
                    cambiarProducto(p.id, {
                      palabrasClave: e.target.value.split(',').map((x) => x.trimStart()),
                    })
                  }
                  placeholder="Cómo aparece en las facturas, separado por comas"
                  aria-label={`Palabras con las que ${p.nombre} aparece en las facturas`}
                />
                <button
                  type="button"
                  className={BOTON}
                  onClick={() => cambiar({ productos: asunto.productos.filter((x) => x.id !== p.id) })}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta titulo="Titular del registro">
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Campo etiqueta="Nombre o razón social">
            <input
              className={ESTILO_CAMPO}
              value={asunto.titular.nombre}
              onChange={(e) => cambiar({ titular: { ...asunto.titular, nombre: e.target.value } })}
            />
          </Campo>
          <Campo etiqueta="RFC" ayuda="Con el RFC se reconoce al emisor de cada CFDI.">
            <input
              className={`${ESTILO_CAMPO} uppercase`}
              value={asunto.titular.rfc ?? ''}
              onChange={(e) => cambiar({ titular: { ...asunto.titular, rfc: e.target.value.toUpperCase().trim() } })}
            />
          </Campo>
        </div>
      </Tarjeta>

      <Tarjeta
        titulo="Licenciatarios y otros usuarios vinculados"
        nota="Quienes usan la marca con un vínculo con el titular: licenciatarios, distribuidores o socios. El contrato o el acta que lo acredita se carga después, como prueba."
      >
        {asunto.vinculados.length > 0 ? (
          <ul className="space-y-2">
            {asunto.vinculados.map((v) => (
              <li key={v.id} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-center">
                <input
                  className={ESTILO_CAMPO}
                  value={v.nombre}
                  onChange={(e) => cambiarVinculado(v.id, { nombre: e.target.value })}
                  placeholder="Nombre o razón social"
                  aria-label="Nombre del usuario vinculado"
                />
                <input
                  className={`${ESTILO_CAMPO} uppercase`}
                  value={v.rfc ?? ''}
                  onChange={(e) => cambiarVinculado(v.id, { rfc: e.target.value.toUpperCase().trim() })}
                  placeholder="RFC"
                  aria-label="RFC del usuario vinculado"
                />
                <select
                  className={ESTILO_CAMPO}
                  value={v.tipo}
                  onChange={(e) => cambiarVinculado(v.id, { tipo: e.target.value as TipoVinculado })}
                  aria-label="Tipo de vínculo"
                >
                  {TIPOS_VINCULADO.map((t) => (
                    <option key={t.valor} value={t.valor}>
                      {t.texto}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={BOTON}
                  onClick={() => cambiar({ vinculados: asunto.vinculados.filter((x) => x.id !== v.id) })}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">Sin usuarios vinculados.</p>
        )}
        <button
          type="button"
          className={BOTON}
          onClick={() =>
            cambiar({
              vinculados: [...asunto.vinculados, { id: nuevoId('vinc'), nombre: '', rfc: '', tipo: 'licenciatario' }],
            })
          }
        >
          Agregar usuario vinculado
        </button>
      </Tarjeta>

      <Tarjeta titulo="Solicitud de declaración administrativa de caducidad">
        <div className="max-w-xs">
          <Campo etiqueta="Fecha de presentación" ayuda="Con esta fecha se calcula la ventana de tres años.">
            <input
              type="date"
              className={ESTILO_CAMPO}
              value={asunto.fechaSolicitud}
              onChange={(e) => cambiar({ fechaSolicitud: e.target.value })}
            />
          </Campo>
        </div>
      </Tarjeta>

      <Tarjeta
        titulo="Criterios configurables"
        nota="Son criterio profesional o datos por confirmar, no reglas legales. Puede ajustarlos para este asunto."
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Entrada en vigor del Reglamento de la LFPPI">
            <input
              type="date"
              className={ESTILO_CAMPO}
              value={asunto.config.fechaVigorReglamento}
              onChange={(e) =>
                cambiar({ config: { ...asunto.config, fechaVigorReglamento: e.target.value, fechaVigorReglamentoConfirmada: false } })
              }
            />
          </Campo>
          <Campo etiqueta="Meses seguidos sin factura para alerta ámbar">
            <input
              type="number"
              min={1}
              max={36}
              className={ESTILO_CAMPO}
              value={asunto.config.mesesAlertaAmbar}
              onChange={(e) =>
                cambiar({ config: { ...asunto.config, mesesAlertaAmbar: Math.max(1, Number(e.target.value) || 1) } })
              }
            />
          </Campo>
          <Campo etiqueta="Mínimo de operaciones antes del aviso de uso esporádico">
            <input
              type="number"
              min={1}
              className={ESTILO_CAMPO}
              value={asunto.config.minimoOperaciones}
              onChange={(e) =>
                cambiar({ config: { ...asunto.config, minimoOperaciones: Math.max(1, Number(e.target.value) || 1) } })
              }
            />
          </Campo>
        </div>
        <label className="flex items-center gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-stone-300"
            checked={asunto.config.fechaVigorReglamentoConfirmada}
            onChange={(e) => cambiar({ config: { ...asunto.config, fechaVigorReglamentoConfirmada: e.target.checked } })}
          />
          Ya confirmé la fecha de entrada en vigor del Reglamento
        </label>
      </Tarjeta>
    </div>
  );
}
