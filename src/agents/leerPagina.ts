// Descarga segura de una página del sitio oficial de una tienda. Fuente: docs/spec/03-agentes.md §6.4.
// Solo https, solo dominios de la lista (también tras cada redirección), con tope de tiempo y de tamaño.

export type PaginaLeida = { url: string; titulo: string | null; texto: string };

export type OpcionesLeerPagina = {
  /** Para las pruebas. Por defecto, `fetch` global. */
  fetch?: typeof fetch;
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

/** Texto visible de un documento HTML: sin scripts, estilos ni etiquetas. Los `mailto:` se conservan. */
export function textoDeHtml(html: string): { titulo: string | null; texto: string } {
  const titulo = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const cuerpo = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    // Un correo o un formulario pueden estar solo en el enlace: se dejan a la vista.
    .replace(/<a\b[^>]*\bhref\s*=\s*["']?(mailto:[^"'\s>?]+|https:\/\/[^"'\s>]+)[^>]*>/gi, (_todo, destino: string) => ` ${destino.replace(/^mailto:/i, '')} `)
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
  const maxBytes = opciones.maxBytes ?? MAX_BYTES_PAGINA;
  const maxCaracteres = opciones.maxCaracteres ?? MAX_CARACTERES_PAGINA;
  const tope = AbortSignal.timeout(opciones.topeMs ?? TOPE_PAGINA_MS);
  const signal = opciones.signal ? AbortSignal.any([opciones.signal, tope]) : tope;

  let actual = urlPermitida(url, dominios);
  for (let salto = 0; ; salto += 1) {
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
    const { titulo, texto } = tipo.startsWith('text/plain') ? { titulo: null, texto: cuerpo.trim() } : textoDeHtml(cuerpo);
    return { url: actual.href, titulo, texto: texto.slice(0, maxCaracteres) };
  }
}
