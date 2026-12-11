import type { Asunto } from '@/lib/tipos.ts';
import { calcularVentana, esFechaValida, fechaEnTexto, reglamentoAplicable } from '@/lib/ventana.ts';

export function faltantes(asunto: Asunto): string[] {
  const lista: string[] = [];
  if (!asunto.denominacion.trim() && asunto.tipoMarca !== 'innominada') lista.push('la denominación de la marca');
  if (!asunto.clase.trim()) lista.push('la clase');
  if (asunto.productos.filter((p) => p.nombre.trim()).length === 0) lista.push('al menos un producto o servicio');
  if (!asunto.titular.nombre.trim()) lista.push('el nombre del titular');
  if (!esFechaValida(asunto.fechaSolicitud)) lista.push('la fecha de presentación de la solicitud de caducidad');
  return lista;
}

export function ResumenVentana({ asunto }: { asunto: Asunto }) {
  const falta = faltantes(asunto);
  const hayFecha = esFechaValida(asunto.fechaSolicitud);
  const ventana = hayFecha ? calcularVentana(asunto.fechaSolicitud) : null;
  const reglamento =
    hayFecha && esFechaValida(asunto.config.fechaVigorReglamento)
      ? reglamentoAplicable(
          asunto.fechaSolicitud,
          asunto.config.fechaVigorReglamento,
          asunto.config.fechaVigorReglamentoConfirmada,
        )
      : null;

  return (
    <aside className="space-y-4 lg:sticky lg:top-6">
      <section className="rounded-lg border border-stone-200 bg-white p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Ventana de tres años</h2>
        {ventana ? (
          <>
            <p className="mt-2 text-lg font-semibold leading-snug text-stone-900">
              Del {fechaEnTexto(ventana.inicio)} al {fechaEnTexto(ventana.fin)}
            </p>
            <p className="mt-2 text-sm text-stone-600">
              Ambos días inclusive. Abarca {ventana.meses.length} meses calendario
              {ventana.meses.length === 37 ? '; el primero y el último son parciales.' : '.'}
            </p>
            <p className="mt-3 text-xs text-stone-500">
              Tres años consecutivos inmediatos anteriores a la presentación de la solicitud: artículos 235 y 260,
              fracción II, de la LFPPI.
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-stone-500">
            Capture la fecha de presentación de la solicitud de caducidad para calcular la ventana.
          </p>
        )}
      </section>

      {reglamento ? (
        <section className="rounded-lg border border-stone-200 bg-white p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Reglamento aplicable</h2>
          <p className="mt-2 text-sm font-medium text-stone-900">
            Se cita el {reglamento.articulo} del {reglamento.ordenamiento}
            {reglamento.soloPorNumero ? ', solo por número.' : '.'}
          </p>
          <p className="mt-2 text-sm text-stone-600">
            Los asuntos se rigen por las disposiciones vigentes al momento de su presentación.
          </p>
          <p
            className={`mt-3 rounded-md px-3 py-2 text-xs ${
              asunto.config.fechaVigorReglamentoConfirmada ? 'bg-stone-100 text-stone-600' : 'bg-amber-50 text-amber-900'
            }`}
          >
            {reglamento.nota}
          </p>
        </section>
      ) : null}

      <section className="rounded-lg border border-stone-200 bg-white p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Estado del alta</h2>
        {falta.length === 0 ? (
          <p className="mt-2 text-sm text-emerald-800">El asunto está completo. Ya puede cargar pruebas.</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-stone-700">Falta capturar:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-stone-600">
              {falta.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </>
        )}
      </section>
    </aside>
  );
}
