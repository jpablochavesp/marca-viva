// Criterios judiciales de apoyo. Se muestran solo por registro digital o clave.
// Interpretan la Ley de la Propiedad Industrial abrogada: son orientación, no obligatorios.

export interface Criterio {
  registro: string;
  /** Clave de la tesis, cuando se cuenta con ella. */
  clave?: string;
  /** Para qué lo usa la aplicación. No es el rubro ni el texto de la tesis. */
  tema: string;
}

export const NOTA_CRITERIOS = 'Verificar texto antes de citar en un escrito.';

export const CRITERIOS: Record<string, Criterio> = {
  '2004397': { registro: '2004397', clave: 'I.1o.A.8 A (10a.)', tema: 'Valor de las facturas para demostrar el uso' },
  '2015428': { registro: '2015428', tema: 'Facturas propias del titular' },
  '2008332': { registro: '2008332', clave: 'I.1o.A.87 A (10a.)', tema: 'Facturas emitidas por terceros' },
  '2007757': { registro: '2007757', clave: 'I.1o.A.81 A (10a.)', tema: 'Uso por licenciatario sin licencia inscrita' },
  '2005205': { registro: '2005205', clave: 'I.4o.A.81 A (10a.)', tema: 'Uso por licenciatario sin licencia inscrita' },
  '2013094': { registro: '2013094', clave: 'I.1o.A.147 A (10a.)', tema: 'Uso por un socio de la persona moral titular' },
  '166360': { registro: '166360', clave: 'I.7o.A.654 A', tema: 'Catálogos: debe probarse su distribución' },
  '171665': { registro: '171665', clave: 'I.7o.A.534 A', tema: 'Inspección ocular y uso anterior' },
  '172557': { registro: '172557', tema: 'Fotografías y publicidad en copia simple' },
  '2011077': { registro: '2011077', clave: 'I.1o.A.120 A (10a.)', tema: 'Principio de especialidad' },
  '2023270': { registro: '2023270', clave: '2a. IX/2021 (10a.)', tema: 'Uso real y efectivo' },
  '2014361': { registro: '2014361', tema: 'Carga de la prueba del uso' },
};

/** "registro digital 2004397, tesis I.1o.A.8 A (10a.)" */
export function citaCriterio(registro: string): string {
  const c = CRITERIOS[registro];
  if (!c) return `registro digital ${registro}`;
  return c.clave ? `registro digital ${c.registro}, tesis ${c.clave}` : `registro digital ${c.registro}`;
}
