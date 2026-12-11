import type { EstadoMarca, Fuerza, TipoPrueba, TipoVinculado } from './tipos.ts';

export const ETIQUETA_TIPO: Record<TipoPrueba, string> = {
  cfdi: 'Factura CFDI (XML)',
  factura_pdf: 'Factura (PDF o impresa)',
  listado_facturas: 'Listado de facturas',
  contrato_licencia: 'Contrato de licencia',
  contrato_distribucion: 'Contrato de distribución',
  acta_constitutiva: 'Acta constitutiva (vínculo de socio)',
  constancia_fiscal: 'Constancia de situación fiscal',
  recibo_servicios: 'Recibo de servicios del establecimiento',
  publicidad: 'Publicidad',
  catalogo: 'Catálogo o folleto',
  fotografia: 'Fotografía',
  publicacion_web: 'Publicación en página web o red social',
  inspeccion_ocular: 'Inspección ocular (Maps, Street View o página web)',
  fe_hechos: 'Fe de hechos notarial',
  documento_tercero: 'Documento de operación emitido por un tercero',
  otro: 'Otro documento',
};

export const ETIQUETA_FUERZA: Record<Fuerza, string> = {
  fuerte: 'Fuerte',
  media: 'Media',
  debil: 'Débil',
  no_sirve: 'No sirve',
  no_aplica: 'Vínculo',
};

export const ESTILO_FUERZA: Record<Fuerza, string> = {
  fuerte: 'bg-emerald-700 text-white',
  media: 'bg-emerald-200 text-emerald-950',
  debil: 'bg-stone-200 text-stone-800',
  no_sirve: 'bg-white text-stone-500 ring-1 ring-inset ring-stone-300',
  no_aplica: 'bg-sky-100 text-sky-900',
};

export const ETIQUETA_MARCA: Record<EstadoMarca, string> = {
  como_registrada: 'Como fue registrada',
  diferencia_por_decidir: 'Diferencia por decidir',
  modificada_no_altera: 'Con modificaciones que no alteran el carácter distintivo',
  modificada_altera: 'Con modificaciones que sí lo alteran',
  no_consta_xml: 'No consta en el XML',
  no_aparece: 'Confirmo que no aparece en ningún lado',
  sin_determinar: 'Sin determinar',
};

export const ETIQUETA_VINCULADO: Record<TipoVinculado, string> = {
  licenciatario: 'licenciatario',
  distribuidor: 'distribuidor',
  socio: 'socio del titular',
  otro: 'otro vínculo',
};
