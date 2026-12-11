// Tipos del dominio. Sin dependencias: lógica pura.

/** Fecha en formato AAAA-MM-DD. Se manejan como texto para evitar husos horarios. */
export type FechaIso = string;

export type Fuerza = 'fuerte' | 'media' | 'debil' | 'no_sirve' | 'no_aplica';

export type TipoPrueba =
  | 'cfdi'
  | 'factura_pdf'
  | 'listado_facturas'
  | 'contrato_licencia'
  | 'contrato_distribucion'
  | 'acta_constitutiva'
  | 'constancia_fiscal'
  | 'recibo_servicios'
  | 'publicidad'
  | 'catalogo'
  | 'fotografia'
  | 'publicacion_web'
  | 'inspeccion_ocular'
  | 'fe_hechos'
  | 'documento_tercero'
  | 'otro';

export const TIPOS_FACTURA: TipoPrueba[] = ['cfdi', 'factura_pdf'];
export const TIPOS_VINCULO: TipoPrueba[] = [
  'contrato_licencia',
  'contrato_distribucion',
  'acta_constitutiva',
];

/**
 * como_registrada: la marca aparece (en un CFDI, en el concepto o en el nombre del emisor).
 * diferencia_por_decidir: se detectó una diferencia entre el signo usado y el registrado.
 *   No baja la calificación: el abogado decide entre las tres opciones del artículo 233 LFPPI.
 * modificada_no_altera: con modificaciones que no alteran el carácter distintivo (no baja).
 * modificada_altera: con modificaciones que sí lo alteran (baja a débil).
 * no_consta_xml: CFDI cuyo XML no menciona la marca. No se descarta: suele aparecer en el
 *   logotipo de la representación impresa.
 * no_aparece: el abogado confirmó que la marca no aparece en ningún lado.
 */
export type EstadoMarca =
  | 'como_registrada'
  | 'diferencia_por_decidir'
  | 'modificada_no_altera'
  | 'modificada_altera'
  | 'no_consta_xml'
  | 'no_aparece'
  | 'sin_determinar';

export interface Producto {
  id: string;
  nombre: string;
  /** Palabras con las que el producto suele aparecer en facturas. Ayudan a la relación por texto. */
  palabrasClave?: string[];
}

export type TipoVinculado = 'licenciatario' | 'distribuidor' | 'socio' | 'otro';

export interface Vinculado {
  id: string;
  nombre: string;
  rfc?: string;
  tipo: TipoVinculado;
}

/** Criterio profesional del abogado, no regla legal. Todo es configurable por asunto. */
export interface ReglasFuerza {
  cfdiTitular: Fuerza;
  /** CFDI cuyo XML no menciona la marca y aún no se confirma que aparece en la factura impresa. */
  cfdiMarcaNoConstaXml: Fuerza;
  facturaSinTimbre: Fuerza;
  facturaTercero: Fuerza;
  facturaTerceroConVinculo: Fuerza;
  facturaTerceroSinVinculo: Fuerza;
  marcaModificada: Fuerza;
  indicioConFecha: Fuerza;
  indicioSinFecha: Fuerza;
}

export interface Configuracion {
  /** Entrada en vigor del Reglamento de la LFPPI. Valor provisional, por confirmar. */
  fechaVigorReglamento: FechaIso;
  fechaVigorReglamentoConfirmada: boolean;
  /** Meses consecutivos sin factura a partir de los cuales el producto queda en ámbar. */
  mesesAlertaAmbar: number;
  /** Menos operaciones que este número en la ventana genera el aviso de uso esporádico. */
  minimoOperaciones: number;
  fuerza: ReglasFuerza;
}

export const CONFIGURACION_INICIAL: Configuracion = {
  fechaVigorReglamento: '2026-07-22',
  fechaVigorReglamentoConfirmada: false,
  mesesAlertaAmbar: 3,
  minimoOperaciones: 4,
  fuerza: {
    cfdiTitular: 'fuerte',
    cfdiMarcaNoConstaXml: 'media',
    facturaSinTimbre: 'debil',
    facturaTercero: 'media',
    facturaTerceroConVinculo: 'fuerte',
    facturaTerceroSinVinculo: 'debil',
    marcaModificada: 'debil',
    indicioConFecha: 'media',
    indicioSinFecha: 'debil',
  },
};

export interface Asunto {
  denominacion: string;
  tipoMarca: 'nominativa' | 'mixta' | 'innominada' | 'tridimensional' | 'otra';
  clase: string;
  /** Imagen del signo, si la marca es mixta o innominada: data URL o ruta pública. */
  signo?: string;
  productos: Producto[];
  titular: { nombre: string; rfc?: string };
  vinculados: Vinculado[];
  /** Fecha de presentación de la solicitud de declaración administrativa de caducidad. */
  fechaSolicitud: FechaIso;
  config: Configuracion;
}

export interface Usuario {
  tipo: 'titular' | 'vinculado' | 'tercero';
  vinculadoId?: string;
  nombre?: string;
  rfc?: string;
}

/** Datos propios de las pruebas que acreditan el vínculo entre un tercero y el titular. */
export interface DatosVinculo {
  vinculadoId?: string;
  rfc?: string;
  vigenciaInicio: FechaIso | null;
  /** null significa vigencia indefinida. */
  vigenciaFin: FechaIso | null;
  productoIds: string[] | 'todos';
}

export interface DatosInspeccion {
  url: string;
  puntos: string[];
  fechaCaptura: FechaIso | null;
}

export interface HechoFechado {
  fecha: FechaIso | null;
  descripcion: string;
  productoIds: string[];
}

export interface ConceptoCfdi {
  claveProdServ: string;
  noIdentificacion: string;
  cantidad: number | null;
  claveUnidad: string;
  unidad: string;
  descripcion: string;
  valorUnitario: number | null;
  importe: number | null;
}

export interface Cfdi {
  version: string;
  serie: string;
  folio: string;
  /** Fecha y hora de emisión tal como viene en el XML. */
  fechaHora: string;
  /** Día de emisión, AAAA-MM-DD. */
  fecha: FechaIso;
  tipoDeComprobante: string;
  moneda: string;
  lugarExpedicion: string;
  subTotal: number | null;
  total: number | null;
  emisor: { rfc: string; nombre: string; regimenFiscal: string };
  receptor: { rfc: string; nombre: string; usoCfdi: string };
  conceptos: ConceptoCfdi[];
  timbre: { uuid: string; fechaTimbrado: string; rfcProvCertif: string } | null;
}

export interface RelacionConcepto {
  indice: number;
  mencionaMarca: boolean;
  productoId: string | null;
}

/** Ficha de una prueba. Todos los campos pueden corregirse a mano. */
export interface Prueba {
  id: string;
  tipo: TipoPrueba;
  archivo?: string;
  descripcion: string;
  /** Fecha del hecho que la prueba acredita. null si no tiene. */
  fecha: FechaIso | null;
  /** La fecha consta en el propio documento o puede comprobarse. */
  fechaComprobable: boolean;
  productoIds: string[];
  marca: EstadoMarca;
  /** Descripción de la diferencia entre el signo usado y el registrado. */
  diferenciaMarca?: string;
  usuario: Usuario;
  /** El abogado marcó que no existe vínculo entre el tercero y el titular. */
  sinVinculo?: boolean;
  timbrado?: boolean;
  /** Casilla: la marca aparece en la representación impresa de la factura. */
  marcaEnImpresa?: boolean;
  satVerificado?: boolean;
  /** Catálogos y publicidad: hay prueba, aunque sea indiciaria, de que se distribuyó. */
  distribucionAcreditada?: boolean;
  /** Fotografías y publicidad: certificada o contenida en fe de hechos. */
  certificada?: boolean;
  vinculo?: DatosVinculo;
  inspeccion?: DatosInspeccion;
  /** Fe de hechos: cuenta la fecha de cada hecho, no la del instrumento. */
  hechos?: HechoFechado[];
  cfdi?: Cfdi;
  relaciones?: RelacionConcepto[];
  corregidaAMano?: boolean;
  /** Explicación de la IA sobre lo que vio. Es una propuesta: el abogado la revisa. */
  analisisIA?: string;
  /** Propuesta de la IA que requiere una decisión del abogado (por ejemplo, marcar una casilla). */
  sugerenciaIA?: string;
  /** Nombre del archivo con la representación impresa de la factura. */
  impresa?: string;
}

export type ValorProbatorio = 'principal' | 'indicio' | 'vinculo' | 'ninguno';

export interface Calificacion {
  /** Fuerza general. En facturas de tercero es la mejor de sus conceptos. */
  fuerza: Fuerza;
  /**
   * Facturas de tercero: fuerza por producto, porque el contrato se evalúa por concepto.
   * Los conceptos amparados por el contrato suben a fuerte; los demás quedan en media.
   */
  fuerzaPorProducto?: Record<string, Fuerza>;
  /** Productos de la factura cuyo vínculo con el titular falta acreditar. */
  productosPorAcreditar: string[];
  valor: ValorProbatorio;
  fueraDePeriodo: boolean;
  vinculoPorAcreditar: boolean;
  /** Hechos que la prueba acredita. */
  acredita: string[];
  razones: string[];
  advertencias: string[];
  sugerencias: string[];
  /** Registros digitales de apoyo. Verificar texto antes de citar en un escrito. */
  apoyos: string[];
}
