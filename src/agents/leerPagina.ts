// Descarga segura de una página del sitio oficial de una tienda. Fuente: docs/spec/03-agentes.md §6.4.
// Solo https, solo dominios de la lista y solo direcciones públicas (también tras cada redirección),
// con tope de tiempo y de tamaño.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export type PaginaLeida = { url: string; titulo: string | null; texto: string };

export type OpcionesLeerPagina = {
  /** Para las pruebas. Por defecto, `fetch` global. */
  fetch?: typeof fetch;
  /** Para las pruebas. Por defecto, el DNS del sistema: todas las direcciones (A y AAAA) del nombre. */
  resolver?: (host: string) => Promise<string[]>;
  /** Señal de la corrida: al abortarse, se corta la descarga. */
  signal?: AbortSignal;
  topeMs?: number;
  maxBytes?: number;
  maxCaracteres?: number;
};

export class PaginaNoPermitida extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'PaginaNoPermitida';
  }
}

export const TOPE_PAGINA_MS = 6_000;
export const MAX_BYTES_PAGINA = 500_000;
export const MAX_CARACTERES_PAGINA = 8_000;
const MAX_REDIRECCIONES = 3;

function grupos6(ip: string): number[] | null {
  let texto = ip.toLowerCase().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  // Una cola IPv4 («::ffff:10.0.0.1») equivale a dos grupos.
  const cola = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(texto);
  if (cola) {
    const [a, b, c, d] = cola.slice(2).map(Number) as [number, number, number, number];
    texto = `${cola[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const mitades = texto.split('::');
  if (mitades.length > 2) return null;
  const partes = (t: string) => (t === '' ? [] : t.split(':').map(g => parseInt(g, 16)));
  const antes = partes(mitades[0] ?? '');
  const despues = mitades.length === 2 ? partes(mitades[1] ?? '') : [];
  const relleno = mitades.length === 2 ? 8 - antes.length - despues.length : 0;
  const todos = [...antes, ...Array<number>(Math.max(0, relleno)).fill(0), ...despues];
  return todos.length === 8 && todos.every(g => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? todos : null;
}

function publica4(a: number, b: number, c: number): boolean {
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;      // «esta red», privada, bucle, multidifusión y reservadas
  if (a === 100 && b >= 64 && b <= 127) return false;                   // CGNAT
  if (a === 169 && b === 254) return false;                             // enlace local (metadatos de nube)
  if (a === 172 && b >= 16 && b <= 31) return false;                    // privada
  if (a === 192 && b === 168) return false;                             // privada
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;       // asignaciones de protocolo y documentación
  if (a === 192 && b === 88 && c === 99) return false;                  // 6to4
  if (a === 198 && (b === 18 || b === 19)) return false;                // pruebas de rendimiento
  if ((a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113)) return false; // documentación
  return true;
}

/**
 * `ip` es una dirección pública de Internet: ni privada, ni reservada, ni de enlace local, ni de bucle.
 * Lo que no se reconoce como dirección no es pública.
 */
export function esDireccionPublica(ip: string): boolean {
  const version = isIP(ip.replace(/^\[|\]$/g, ''));
  if (version === 4) {
    const [a, b, c] = ip.split('.').map(Number) as [number, number, number];
    return publica4(a, b, c);
  }
  if (version !== 6) return false;
  const g = grupos6(ip);
  if (!g) return false;
  const [g0, g1, g2, g3, g4, g5, g6, g7] = g as [number, number, number, number, number, number, number, number];
  const v4 = () => publica4(g6 >> 8, g6 & 0xff, g7 >> 8);
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0) {
    if (g5 === 0xffff) return v4();          // IPv4 mapeada: vale lo que valga la IPv4
    return false;                            // ::, ::1 y las IPv4 «compatibles»
  }
  if (g0 === 0x64 && g1 === 0xff9b) return g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 ? v4() : false; // NAT64
  if ((g0 & 0xfe00) === 0xfc00) return false;  // local única
  if ((g0 & 0xffc0) === 0xfe80) return false;  // enlace local
  if ((g0 & 0xff00) === 0xff00) return false;  // multidifusión
  if (g0 === 0x2002) return false;             // 6to4
  if (g0 === 0x2001 && (g1 === 0 || g1 === 0xdb8)) return false; // Teredo y documentación
  return (g0 & 0xe000) === 0x2000;             // solo el espacio global asignado (2000::/3)
}

const resolverConDns = async (host: string): Promise<string[]> => (await lookup(host, { all: true })).map(d => d.address);

/**
 * Comprueba que el nombre resuelva solo a direcciones públicas: un subdominio oficial con un registro
 * privado no se pide. Es una comprobación previa: `fetch` vuelve a resolver el nombre al conectar.
 */
async function comprobarDestino(host: string, resolver: (host: string) => Promise<string[]>): Promise<void> {
  let direcciones: string[];
  try {
    direcciones = await resolver(host);
  } catch {
    throw new PaginaNoPermitida(`No se pudo resolver ${host}.`);
  }
  if (direcciones.length === 0) throw new PaginaNoPermitida(`No se pudo resolver ${host}.`);
  if (!direcciones.every(esDireccionPublica)) throw new PaginaNoPermitida(`${host} no resuelve a una dirección pública.`);
}

/** `host` es uno de los dominios o un subdominio suyo. */
export function enDominios(host: string, dominios: readonly string[]): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  return dominios.some((d) => {
    const dominio = d.toLowerCase();
    return h === dominio || h.endsWith(`.${dominio}`);
  });
}

/** Devuelve la URL si es https, sin credenciales ni puerto propio, y de un dominio de la lista. Si no, lanza. */
export function urlPermitida(url: string, dominios: readonly string[]): URL {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new PaginaNoPermitida('La dirección no es válida.');
  }
  if (u.protocol !== 'https:') throw new PaginaNoPermitida('Solo se abren páginas https.');
  if (u.username !== '' || u.password !== '') throw new PaginaNoPermitida('La dirección no puede llevar credenciales.');
  if (u.port !== '') throw new PaginaNoPermitida('La dirección no puede llevar un puerto propio.');
  // Nunca una IP escrita a mano, aunque alguien la haya puesto en la lista de dominios.
  if (isIP(u.hostname.replace(/^\[|\]$/g, '')) !== 0) throw new PaginaNoPermitida('La dirección no puede ser una IP.');
  if (!enDominios(u.hostname, dominios)) throw new PaginaNoPermitida(`${u.hostname} no es un dominio oficial de la tienda.`);
  return u;
}

const ENTIDADES: Readonly<Record<string, string>> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', ntilde: 'ñ', Ntilde: 'Ñ', uuml: 'ü', Uuml: 'Ü', iquest: '¿', iexcl: '¡',
};

function sinEntidades(texto: string): string {
  return texto.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (todo, cuerpo: string) => {
    if (cuerpo.startsWith('#')) {
      const codigo = cuerpo[1]?.toLowerCase() === 'x' ? parseInt(cuerpo.slice(2), 16) : parseInt(cuerpo.slice(1), 10);
      return Number.isFinite(codigo) && codigo > 0 && codigo <= 0x10ffff ? String.fromCodePoint(codigo) : ' ';
    }
    return ENTIDADES[cuerpo] ?? todo;
  });
}

/** Destino de un enlace, a la vista: el correo de un `mailto:` o la dirección https completa. Lo demás, nada. */
function destinoDe(href: string, base: string | undefined): string {
  const crudo = sinEntidades(href).trim();
  if (/^mailto:/i.test(crudo)) return crudo.replace(/^mailto:/i, '').replace(/\?.*$/, '');
  try {
    const u = new URL(crudo, base);
    u.hash = '';
    return u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
}

/**
 * Texto visible de un documento HTML: sin scripts, estilos ni etiquetas. El destino de cada enlace
 * queda escrito completo (los relativos se resuelven contra `base`), para poder comprobar que un
 * correo o un formulario está publicado en la página.
 */
export function textoDeHtml(html: string, base?: string): { titulo: string | null; texto: string } {
  const titulo = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const cuerpo = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    // Un correo o un formulario pueden estar solo en el enlace: se dejan a la vista.
    .replace(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi,
      (_todo, a?: string, b?: string, c?: string) => ` ${destinoDe(a ?? b ?? c ?? '', base)} `)
    .replace(/<\/?(p|div|br|li|ul|ol|tr|td|th|h[1-6]|section|article|header|footer|main|nav|table)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const limpio = (t: string) => sinEntidades(t).replace(/[^\S\n]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim();
  return { titulo: titulo ? limpio(titulo).replace(/\n/g, ' ').slice(0, 200) || null : null, texto: limpio(cuerpo) };
}

async function leerCuerpo(respuesta: Response, maxBytes: number): Promise<string> {
  const declarado = Number(respuesta.headers.get('content-length'));
  if (Number.isFinite(declarado) && declarado > maxBytes) throw new PaginaNoPermitida('La página pesa más de lo permitido.');
  if (!respuesta.body) return '';
  const lector = respuesta.body.getReader();
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await lector.cancel().catch(() => {});
      throw new PaginaNoPermitida('La página pesa más de lo permitido.');
    }
    trozos.push(value);
  }
  const bytes = new Uint8Array(total);
  let desde = 0;
  for (const t of trozos) {
    bytes.set(t, desde);
    desde += t.byteLength;
  }
  return new TextDecoder('utf-8').decode(bytes);
}

/**
 * Descarga `url` y devuelve su texto. Lanza `PaginaNoPermitida` si la dirección, una redirección
 * o el contenido no cumplen las reglas; lanza el error de red o de aborto tal cual.
 * Las redirecciones se siguen a mano para comprobar el dominio de cada salto.
 */
export async function leerPaginaSegura(url: string, dominios: readonly string[], opciones: OpcionesLeerPagina = {}): Promise<PaginaLeida> {
  const pedir = opciones.fetch ?? fetch;
  const resolver = opciones.resolver ?? resolverConDns;
  const maxBytes = opciones.maxBytes ?? MAX_BYTES_PAGINA;
  const maxCaracteres = opciones.maxCaracteres ?? MAX_CARACTERES_PAGINA;
  const tope = AbortSignal.timeout(opciones.topeMs ?? TOPE_PAGINA_MS);
  const signal = opciones.signal ? AbortSignal.any([opciones.signal, tope]) : tope;

  let actual = urlPermitida(url, dominios);
  for (let salto = 0; ; salto += 1) {
    // En cada salto: el nombre ya pasó la lista; ahora, a dónde apunta.
    await comprobarDestino(actual.hostname, resolver);
    signal.throwIfAborted(); // la resolución de nombres no se puede abortar: se comprueba al volver
    const respuesta = await pedir(actual.href, {
      redirect: 'manual',
      signal,
      headers: { accept: 'text/html,text/plain;q=0.9', 'user-agent': 'ReclamoListo/1.0' },
    });
    if (respuesta.status >= 300 && respuesta.status < 400) {
      await respuesta.body?.cancel().catch(() => {});
      const destino = respuesta.headers.get('location');
      if (!destino) throw new PaginaNoPermitida('La página redirige sin decir a dónde.');
      if (salto >= MAX_REDIRECCIONES) throw new PaginaNoPermitida('La página redirige demasiadas veces.');
      actual = urlPermitida(new URL(destino, actual).href, dominios);
      continue;
    }
    if (!respuesta.ok) {
      await respuesta.body?.cancel().catch(() => {});
      throw new PaginaNoPermitida(`La página respondió ${respuesta.status}.`);
    }
    const tipo = (respuesta.headers.get('content-type') ?? '').toLowerCase();
    if (!tipo.startsWith('text/html') && !tipo.startsWith('text/plain') && !tipo.startsWith('application/xhtml+xml')) {
      await respuesta.body?.cancel().catch(() => {});
      throw new PaginaNoPermitida('La página no es un documento de texto.');
    }
    const cuerpo = await leerCuerpo(respuesta, maxBytes);
    const { titulo, texto } = tipo.startsWith('text/plain') ? { titulo: null, texto: cuerpo.trim() } : textoDeHtml(cuerpo, actual.href);
    return { url: actual.href, titulo, texto: texto.slice(0, maxCaracteres) };
  }
}
