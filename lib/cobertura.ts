// Matriz de cobertura: meses de la ventana por producto o servicio del registro.
// Regla de conjunto: el verde lo dan las facturas. Los indicios corroboran, no cubren.

import { calificar, fechaEfectiva, fuerzaPara } from './calificacion.ts';
import { TIPOS_FACTURA } from './tipos.ts';
import type { Asunto, Calificacion, FechaIso, Prueba } from './tipos.ts';
import { calcularVentana, enVentana, mesDe } from './ventana.ts';
import type { Ventana } from './ventana.ts';

export type NivelCelda = 'fuerte' | 'media' | 'debil' | 'ninguna';
export type NivelProducto = 'rojo' | 'ambar' | 'verde';

export interface Celda {
  mes: string;
  nivel: NivelCelda;
  /** El mes tiene al menos una factura fuerte o media. */
  cubierto: boolean;
  /** Facturas del mes. */
  principales: string[];
  /** Indicios que corroboran el mes. */
  corroboraciones: string[];
}

export interface Racha {
  desde: string;
  hasta: string;
  meses: number;
}

export interface FilaCobertura {
  productoId: string;
  /**
   * Rojo: ninguna prueba dentro de la ventana (riesgo de caducidad parcial, artículo 235 LFPPI).
   * Ámbar: periodos sin factura iguales o mayores al umbral (alerta de solidez, no requisito legal).
   * Verde: cobertura mensual.
   */
  nivel: NivelProducto;
  celdas: Celda[];
  /** Facturas fuertes o medias dentro de la ventana. */
  operaciones: number;
  usoEsporadico: boolean;
  rachasSinFactura: Racha[];
  /** Indicios del producto que no tienen fecha y no pueden ubicarse en un mes. */
  sinFecha: string[];
  /** El producto solo tiene indicios: no hay factura que corroborar. */
  soloIndicios: boolean;
  /** Está en rojo, pero tiene pruebas sin fecha: lo que falta es fecharlas o certificarlas. */
  soloSinFecha: boolean;
}

export interface Cobertura {
  ventana: Ventana;
  filas: FilaCobertura[];
  calificaciones: Record<string, Calificacion>;
  fueraDePeriodo: string[];
  noSirven: string[];
  vinculosPorAcreditar: string[];
  /** Pruebas con una diferencia entre el signo usado y el registrado que el abogado debe decidir. */
  diferenciasPorDecidir: string[];
}

/** Fechas dentro de la ventana en las que la prueba acredita algo sobre el producto. */
function fechasPara(p: Prueba, productoId: string, ventana: Ventana): FechaIso[] {
  if (p.tipo === 'fe_hechos') {
    return (p.hechos ?? [])
      .filter((h) => h.fecha && enVentana(h.fecha, ventana) && h.productoIds.includes(productoId))
      .map((h) => h.fecha as FechaIso);
  }
  if (!p.productoIds.includes(productoId)) return [];
  const fecha = fechaEfectiva(p);
  return fecha && enVentana(fecha, ventana) ? [fecha] : [];
}

function tocaProducto(p: Prueba, productoId: string): boolean {
  if (p.tipo === 'fe_hechos') return (p.hechos ?? []).some((h) => h.productoIds.includes(productoId));
  return p.productoIds.includes(productoId);
}

function rachas(celdas: Celda[], umbral: number): Racha[] {
  const resultado: Racha[] = [];
  let inicio = -1;
  for (let i = 0; i <= celdas.length; i++) {
    const vacio = i < celdas.length && !celdas[i].cubierto;
    if (vacio && inicio === -1) inicio = i;
    if (!vacio && inicio !== -1) {
      const meses = i - inicio;
      if (meses >= umbral) resultado.push({ desde: celdas[inicio].mes, hasta: celdas[i - 1].mes, meses });
      inicio = -1;
    }
  }
  return resultado;
}

export function calcularCobertura(asunto: Asunto, pruebas: Prueba[]): Cobertura {
  const ventana = calcularVentana(asunto.fechaSolicitud);
  const calificaciones: Record<string, Calificacion> = {};
  for (const p of pruebas) calificaciones[p.id] = calificar(p, asunto, pruebas);

  const filas: FilaCobertura[] = asunto.productos.map((producto) => {
    const celdas: Celda[] = ventana.meses.map((mes) => ({
      mes,
      nivel: 'ninguna',
      cubierto: false,
      principales: [],
      corroboraciones: [],
    }));
    const porMes = new Map(celdas.map((c) => [c.mes, c]));
    const sinFecha: string[] = [];
    let operaciones = 0;
    let hayPruebaEnVentana = false;

    for (const p of pruebas) {
      const cal = calificaciones[p.id];
      if (cal.fuerza === 'no_sirve' || cal.valor === 'vinculo' || cal.valor === 'ninguno') continue;
      const fechas = fechasPara(p, producto.id, ventana);
      if (fechas.length === 0) {
        if (tocaProducto(p, producto.id) && !fechaEfectiva(p) && p.tipo !== 'fe_hechos') sinFecha.push(p.id);
        continue;
      }
      hayPruebaEnVentana = true;
      const esFactura = TIPOS_FACTURA.includes(p.tipo);
      const fuerza = fuerzaPara(cal, producto.id);
      const cubre = esFactura && (fuerza === 'fuerte' || fuerza === 'media');
      if (cubre) operaciones += 1;
      for (const fecha of fechas) {
        const celda = porMes.get(mesDe(fecha));
        if (!celda) continue;
        if (esFactura) {
          if (!celda.principales.includes(p.id)) celda.principales.push(p.id);
          if (fuerza === 'fuerte') celda.nivel = 'fuerte';
          else if (fuerza === 'media' && celda.nivel !== 'fuerte') celda.nivel = 'media';
          else if (celda.nivel === 'ninguna') celda.nivel = 'debil';
          if (cubre) celda.cubierto = true;
        } else {
          if (!celda.corroboraciones.includes(p.id)) celda.corroboraciones.push(p.id);
          if (celda.nivel === 'ninguna') celda.nivel = 'debil';
        }
      }
    }

    const rachasSinFactura = rachas(celdas, asunto.config.mesesAlertaAmbar);
    const nivel: NivelProducto = !hayPruebaEnVentana ? 'rojo' : rachasSinFactura.length > 0 ? 'ambar' : 'verde';
    return {
      productoId: producto.id,
      nivel,
      celdas,
      operaciones,
      usoEsporadico: hayPruebaEnVentana && operaciones < asunto.config.minimoOperaciones,
      rachasSinFactura,
      sinFecha,
      soloIndicios: hayPruebaEnVentana && celdas.every((c) => c.principales.length === 0),
      soloSinFecha: !hayPruebaEnVentana && sinFecha.length > 0,
    };
  });

  return {
    ventana,
    filas,
    calificaciones,
    fueraDePeriodo: pruebas.filter((p) => calificaciones[p.id].fueraDePeriodo).map((p) => p.id),
    noSirven: pruebas
      .filter((p) => calificaciones[p.id].fuerza === 'no_sirve' && !calificaciones[p.id].fueraDePeriodo)
      .map((p) => p.id),
    vinculosPorAcreditar: pruebas.filter((p) => calificaciones[p.id].vinculoPorAcreditar).map((p) => p.id),
    diferenciasPorDecidir: pruebas
      .filter((p) => p.marca === 'diferencia_por_decidir' && calificaciones[p.id].fuerza !== 'no_sirve')
      .map((p) => p.id),
  };
}
