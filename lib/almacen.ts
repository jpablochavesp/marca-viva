// Todo se guarda en el navegador (localStorage). Nada se envía a un servidor.

import { CONFIGURACION_INICIAL } from './tipos.ts';
import type { Asunto, Prueba } from './tipos.ts';

const CLAVE = 'marca-viva:v1';

export interface Estado {
  asunto: Asunto;
  pruebas: Prueba[];
}

export function asuntoVacio(): Asunto {
  return {
    denominacion: '',
    tipoMarca: 'nominativa',
    clase: '',
    productos: [],
    titular: { nombre: '', rfc: '' },
    vinculados: [],
    fechaSolicitud: '',
    config: structuredClone(CONFIGURACION_INICIAL),
  };
}

export function estadoVacio(): Estado {
  return { asunto: asuntoVacio(), pruebas: [] };
}

export function leerEstado(): Estado {
  try {
    const crudo = window.localStorage.getItem(CLAVE);
    if (!crudo) return estadoVacio();
    const e = JSON.parse(crudo) as Estado;
    const base = asuntoVacio();
    return {
      asunto: {
        ...base,
        ...e.asunto,
        config: { ...base.config, ...e.asunto?.config, fuerza: { ...base.config.fuerza, ...e.asunto?.config?.fuerza } },
      },
      // Versiones anteriores guardaban "modificada": ahora es una diferencia que el abogado decide.
      pruebas: (Array.isArray(e.pruebas) ? e.pruebas : []).map((p) =>
        (p.marca as string) === 'modificada' ? { ...p, marca: 'diferencia_por_decidir' as const, diferenciaMarca: p.diferenciaMarca ?? p.analisisIA } : p,
      ),
    };
  } catch {
    return estadoVacio();
  }
}

/** Devuelve false si el navegador no pudo guardar (por ejemplo, por falta de espacio). */
export function guardarEstado(estado: Estado): boolean {
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(estado));
    return true;
  } catch {
    return false;
  }
}

export function nuevoId(prefijo: string): string {
  return `${prefijo}-${Math.random().toString(36).slice(2, 10)}`;
}
