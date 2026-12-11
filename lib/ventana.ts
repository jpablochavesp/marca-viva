import type { FechaIso } from './tipos.ts';

export interface Ventana {
  inicio: FechaIso;
  fin: FechaIso;
  /** Meses calendario que toca la ventana, en formato AAAA-MM. El primero y el último pueden ser parciales. */
  meses: string[];
}

export interface FundamentoReglamento {
  articulo: string;
  ordenamiento: string;
  /** Si el texto del artículo está disponible en la aplicación o solo se cita por número. */
  soloPorNumero: boolean;
  nota: string;
}

const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;

function esBisiesto(anio: number): boolean {
  return (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;
}

function diasDelMes(anio: number, mes: number): number {
  if (mes === 2) return esBisiesto(anio) ? 29 : 28;
  return [4, 6, 9, 11].includes(mes) ? 30 : 31;
}

function dos(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function esFechaValida(fecha: string): boolean {
  const m = FORMATO.exec(fecha);
  if (!m) return false;
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasDelMes(anio, mes);
}

function exigirFecha(fecha: string): [number, number, number] {
  if (!esFechaValida(fecha)) throw new Error(`Fecha inválida: "${fecha}". Se espera AAAA-MM-DD.`);
  return [Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)), Number(fecha.slice(8, 10))];
}

/**
 * Ventana de tres años: de la misma fecha tres años atrás al día de presentación
 * de la solicitud de caducidad, ambos inclusive (artículos 235 y 260, fracción II, LFPPI).
 * Si la solicitud es de 29 de febrero, el inicio es el 28 de febrero.
 */
export function calcularVentana(fechaSolicitud: FechaIso): Ventana {
  const [anio, mes, dia] = exigirFecha(fechaSolicitud);
  const anioInicio = anio - 3;
  const diaInicio = Math.min(dia, diasDelMes(anioInicio, mes));
  const inicio = `${anioInicio}-${dos(mes)}-${dos(diaInicio)}`;

  const meses: string[] = [];
  let a = anioInicio;
  let m = mes;
  while (a < anio || (a === anio && m <= mes)) {
    meses.push(`${a}-${dos(m)}`);
    m += 1;
    if (m > 12) {
      m = 1;
      a += 1;
    }
  }
  return { inicio, fin: fechaSolicitud, meses };
}

/** Las fechas AAAA-MM-DD se comparan correctamente como texto. */
export function enVentana(fecha: FechaIso, ventana: Ventana): boolean {
  exigirFecha(fecha);
  return fecha >= ventana.inicio && fecha <= ventana.fin;
}

export function mesDe(fecha: FechaIso): string {
  return fecha.slice(0, 7);
}

const NOMBRES_MES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

/** "2026-10-15" se escribe "15 de octubre de 2026". */
export function fechaEnTexto(fecha: FechaIso): string {
  const [anio, mes, dia] = exigirFecha(fecha);
  return `${dia} de ${NOMBRES_MES[mes - 1]} de ${anio}`;
}

/** "2026-10" se escribe "octubre de 2026". */
export function mesEnTexto(mes: string): string {
  return `${NOMBRES_MES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
}

/**
 * Los asuntos se rigen por las disposiciones vigentes al presentarse (Transitorio Tercero
 * del Reglamento de la LFPPI). Solicitudes anteriores a la entrada en vigor citan el
 * artículo 62 del reglamento anterior, solo por número; las demás, el artículo 121.
 */
export function reglamentoAplicable(
  fechaSolicitud: FechaIso,
  fechaVigor: FechaIso,
  fechaVigorConfirmada: boolean,
): FundamentoReglamento {
  exigirFecha(fechaSolicitud);
  exigirFecha(fechaVigor);
  const nota = fechaVigorConfirmada
    ? `Entrada en vigor del Reglamento de la LFPPI: ${fechaEnTexto(fechaVigor)}.`
    : `Entrada en vigor del Reglamento de la LFPPI: ${fechaEnTexto(fechaVigor)} (por confirmar).`;
  if (fechaSolicitud < fechaVigor) {
    return {
      articulo: 'artículo 62',
      ordenamiento: 'Reglamento de la Ley de la Propiedad Industrial',
      soloPorNumero: true,
      nota,
    };
  }
  return {
    articulo: 'artículo 121',
    ordenamiento: 'Reglamento de la Ley Federal de Protección a la Propiedad Industrial',
    soloPorNumero: false,
    nota,
  };
}
