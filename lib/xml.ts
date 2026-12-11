// Lector mínimo de XML, escrito para este proyecto. Sin dependencias y sin IA.
// Cubre lo que usa un CFDI: elementos, atributos, espacios de nombres, comentarios,
// CDATA y entidades. Funciona igual en el navegador y en el servidor.

export interface NodoXml {
  /** Nombre completo, con prefijo: "cfdi:Comprobante". */
  nombre: string;
  /** Nombre sin prefijo: "Comprobante". */
  local: string;
  atributos: Record<string, string>;
  hijos: NodoXml[];
  texto: string;
}

const ENTIDADES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

export function decodificarEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (todo, cuerpo: string) => {
    if (cuerpo.startsWith('#x') || cuerpo.startsWith('#X')) {
      return String.fromCodePoint(parseInt(cuerpo.slice(2), 16));
    }
    if (cuerpo.startsWith('#')) return String.fromCodePoint(parseInt(cuerpo.slice(1), 10));
    return cuerpo in ENTIDADES ? ENTIDADES[cuerpo] : todo;
  });
}

function nombreLocal(nombre: string): string {
  const i = nombre.indexOf(':');
  return i === -1 ? nombre : nombre.slice(i + 1);
}

/** Posición del ">" que cierra la etiqueta, sin confundirse con ">" dentro de comillas. */
function finDeEtiqueta(src: string, desde: number): number {
  let comilla = '';
  for (let i = desde; i < src.length; i++) {
    const c = src[i];
    if (comilla) {
      if (c === comilla) comilla = '';
    } else if (c === '"' || c === "'") {
      comilla = c;
    } else if (c === '>') {
      return i;
    }
  }
  return -1;
}

function leerAtributos(cuerpo: string): Record<string, string> {
  const atributos: Record<string, string> = {};
  const re = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cuerpo)) !== null) {
    atributos[m[1]] = decodificarEntidades(m[2] !== undefined ? m[2] : m[3]);
  }
  return atributos;
}

export function parsearXml(fuente: string): NodoXml {
  const src = fuente.charCodeAt(0) === 0xfeff ? fuente.slice(1) : fuente;
  const pila: NodoXml[] = [];
  let raiz: NodoXml | null = null;
  let i = 0;

  while (i < src.length) {
    const abre = src.indexOf('<', i);
    const hasta = abre === -1 ? src.length : abre;
    if (hasta > i && pila.length > 0) {
      pila[pila.length - 1].texto += decodificarEntidades(src.slice(i, hasta));
    }
    if (abre === -1) break;

    if (src.startsWith('<?', abre)) {
      const fin = src.indexOf('?>', abre);
      if (fin === -1) throw new Error('XML mal formado: instrucción sin cerrar.');
      i = fin + 2;
    } else if (src.startsWith('<!--', abre)) {
      const fin = src.indexOf('-->', abre);
      if (fin === -1) throw new Error('XML mal formado: comentario sin cerrar.');
      i = fin + 3;
    } else if (src.startsWith('<![CDATA[', abre)) {
      const fin = src.indexOf(']]>', abre);
      if (fin === -1) throw new Error('XML mal formado: CDATA sin cerrar.');
      if (pila.length > 0) pila[pila.length - 1].texto += src.slice(abre + 9, fin);
      i = fin + 3;
    } else if (src.startsWith('<!', abre)) {
      const fin = src.indexOf('>', abre);
      if (fin === -1) throw new Error('XML mal formado: declaración sin cerrar.');
      i = fin + 1;
    } else if (src.startsWith('</', abre)) {
      const fin = src.indexOf('>', abre);
      if (fin === -1) throw new Error('XML mal formado: etiqueta de cierre incompleta.');
      const nombre = src.slice(abre + 2, fin).trim();
      const actual = pila.pop();
      if (!actual || actual.nombre !== nombre) {
        throw new Error(`XML mal formado: cierre inesperado de "${nombre}".`);
      }
      i = fin + 1;
    } else {
      const fin = finDeEtiqueta(src, abre + 1);
      if (fin === -1) throw new Error('XML mal formado: etiqueta sin cerrar.');
      const autocierre = src[fin - 1] === '/';
      const cuerpo = src.slice(abre + 1, autocierre ? fin - 1 : fin);
      const corte = cuerpo.search(/\s/);
      const nombre = corte === -1 ? cuerpo : cuerpo.slice(0, corte);
      if (!nombre) throw new Error('XML mal formado: etiqueta sin nombre.');
      const nodo: NodoXml = {
        nombre,
        local: nombreLocal(nombre),
        atributos: corte === -1 ? {} : leerAtributos(cuerpo.slice(corte)),
        hijos: [],
        texto: '',
      };
      if (pila.length > 0) {
        pila[pila.length - 1].hijos.push(nodo);
      } else if (raiz) {
        throw new Error('XML mal formado: más de un elemento raíz.');
      } else {
        raiz = nodo;
      }
      if (!autocierre) pila.push(nodo);
      i = fin + 1;
    }
  }

  if (pila.length > 0) throw new Error(`XML mal formado: falta cerrar "${pila[pila.length - 1].nombre}".`);
  if (!raiz) throw new Error('El archivo no contiene XML.');
  return raiz;
}

/** Valor de un atributo sin distinguir mayúsculas (CFDI 3.2 usa minúsculas; 3.3 y 4.0, mayúscula inicial). */
export function atributo(nodo: NodoXml, nombre: string): string {
  if (nombre in nodo.atributos) return nodo.atributos[nombre];
  const buscado = nombre.toLowerCase();
  for (const clave of Object.keys(nodo.atributos)) {
    if (clave.toLowerCase() === buscado) return nodo.atributos[clave];
  }
  return '';
}

export function hijo(nodo: NodoXml, local: string): NodoXml | null {
  return nodo.hijos.find((h) => h.local === local) ?? null;
}

export function hijos(nodo: NodoXml, local: string): NodoXml[] {
  return nodo.hijos.filter((h) => h.local === local);
}
