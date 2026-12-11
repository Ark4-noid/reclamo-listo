// Comprobaciones y respaldos que el orquestador aplica al resultado de cada agente
// (docs/spec/03-agentes.md §6). El modelo propone; el código comprueba. Todo es código puro.
import {
  AnalisisDerecho, CanalReclamo,
  type Fecha, type Hechos, type NormaId, type Pais, type Relato,
} from '@/contracts';
import { REGLA_DE_PAIS, buscarTienda, motivoNoPermitida, plazo } from '@/legal';
import { fechaLarga } from '@/lib/fechas';
import { FALLA_FIJA } from './plantillas';

/** Relato mínimo cuando el agente Escucha falla: no copia el relato de la persona. */
export function relatoMinimo(relatoEscrito: string | null): Relato {
  return {
    transcripcion: (relatoEscrito?.trim() || 'Nota de voz sin transcribir.').slice(0, 4000),
    resumen: '',
    producto: null,
    problema: 'otro',
    problemaDetalle: FALLA_FIJA.otro,
    fechaCompraDicha: null,
    fechaRecepcionDicha: null,
    fechaFallaDicha: null,
    peticion: null,
    gestionesPrevias: null,
    ofrecidoConGarantia: null,
  };
}

/**
 * Comprueba el análisis del agente Derechos y fija lo que decide el código:
 * - toda norma pertenece al país y se admite en el escenario;
 * - el escenario coincide con el plazo calculado (salvo `fuera_de_alcance`);
 * - `fechaLimite` y `diasRestantes` son los de `plazo()`, no los del modelo.
 * Devuelve null si el análisis no sirve: el orquestador usa entonces `analisisPorReglas`.
 */
export function comprobarAnalisis(propuesto: unknown, hechos: Hechos, hoy: Fecha): AnalisisDerecho | null {
  const leido = AnalisisDerecho.safeParse(propuesto);
  if (!leido.success) return null;
  const d = leido.data;

  if (d.escenario === 'fuera_de_alcance') {
    return { ...d, normaPrincipal: null, normasApoyo: [], fechaLimite: null, diasRestantes: null, origen: 'agente' };
  }
  if (d.normaPrincipal === null) return null;
  const ids: NormaId[] = [d.normaPrincipal, ...d.normasApoyo];
  if (new Set(ids).size !== ids.length) return null;
  if (ids.some(id => motivoNoPermitida(id, hechos, d.escenario) !== null)) return null;

  let r;
  try {
    r = plazo(
      { regla: REGLA_DE_PAIS[hechos.pais], fechaRecepcion: hechos.fechaRecepcion, fechaComprobante: hechos.fechaCompra, peticion: d.peticionRecomendada },
      hoy,
    );
  } catch {
    return null;
  }
  if (r.vencido !== (d.escenario === 'revisar_garantia')) return null;

  const fijado = AnalisisDerecho.safeParse({
    ...d,
    motivoFueraDeAlcance: null,
    fechaLimite: r.vencido ? null : r.fechaLimite,
    diasRestantes: r.vencido ? null : r.diasRestantes,
    origen: 'agente',
  });
  return fijado.success ? fijado.data : null;
}

const SIN_CANAL: CanalReclamo = {
  tipo: 'no_encontrado',
  correo: null,
  urlFormulario: null,
  nombreCanal: null,
  fuenteUrl: null,
  fuenteTitulo: null,
  verificado: false,
  origen: 'ninguno',
  descartados: [],
  notas: null,
};

type Descartado = CanalReclamo['descartados'][number];

/**
 * Nota que fija el código (nunca el modelo) cuando el correo se confirmó en el texto citado de un
 * resultado de la búsqueda en el sitio oficial, y no al leer la página. El orquestador la usa para contarlo.
 */
export const NOTA_CITA_BUSQUEDA = 'Confirmado en un resultado de la búsqueda en el sitio oficial.';

/** Una dirección web reducida a sitio y ruta, sin consulta, fragmento ni barra final. null si no es una dirección. */
export function paginaDe(valor: string | null): string | null {
  if (!valor) return null;
  try {
    const u = new URL(valor.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return `${u.hostname.toLowerCase()}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

// Palabras que delatan un motivo escrito para programadores y no para la persona (CA-19).
const TECNICISMO = /\b[1-5]\d{2}\b|\b(?:https?|css|html|javascript|js|json|dns|ssl|tls|captcha|script|timeout|status|servidor|server|redirec\w*|c[oó]digo|error de)\b/i;

/** El motivo tal cual si se lee en lenguaje llano; si trae tecnicismos, una frase fija según el tipo de candidato. */
function motivoLlano(d: Descartado): string {
  if (!TECNICISMO.test(d.motivo)) return d.motivo;
  return paginaDe(d.valor) !== null ? 'No pudimos abrir esa página.' : 'No pudimos confirmarlo en el sitio oficial de la tienda.';
}

/** Las direcciones web se muestran sin consulta ni fragmento: «…/s/?language=es_MX» queda en «…/s/». */
function valorLlano(valor: string): string {
  if (paginaDe(valor) === null) return valor;
  const u = new URL(valor.trim());
  u.search = '';
  u.hash = '';
  return u.href;
}

/**
 * Qué pasó en esta corrida con la página fuente del directorio, según el resultado real de `leerPagina`:
 * `no_abrio` (se intentó y falló) o `sin_dato` (se abrió y el correo no está en su texto).
 */
export type LecturaFuente = 'no_abrio' | 'sin_dato';

/** Motivo de la página fuente del directorio entre los descartados: dice qué pasó hoy y de dónde viene el dato. */
export function motivoFuente(lectura: LecturaFuente, revisadaEl: Fecha): string {
  const hoy = lectura === 'no_abrio'
    ? 'Hoy no pudimos leerla de forma automática.'
    : 'La abrimos, pero el correo no aparece en el texto que entrega la página.';
  return `${hoy} El dato viene de nuestra revisión del ${fechaLarga(revisadaEl)}.`;
}

const LECTURAS: readonly LecturaFuente[] = ['no_abrio', 'sin_dato'];

/**
 * Regla del canal: un descartado nunca es el canal final. Quita de `descartados` el correo y el
 * formulario elegidos y la página que el canal da como fuente (mismo sitio y ruta), junta los
 * repetidos y deja los motivos en lenguaje llano. Se aplica a todo canal que sale de este módulo.
 *
 * Con el respaldo del directorio (`fuente`), la página fuente solo figura si esta corrida la intentó
 * abrir (`fuente.lectura`), primera y con el motivo de `motivoFuente`. Lo que el modelo haya escrito
 * sobre esa página no cuenta: sin lectura conocida solo se conserva una nota ya fijada por este código.
 */
export function depurarDescartados(
  canal: CanalReclamo, fuente: { revisadaEl: Fecha; lectura: LecturaFuente | null } | null = null,
): CanalReclamo {
  const correo = canal.correo?.trim().toLowerCase() ?? null;
  const formulario = paginaDe(canal.urlFormulario);
  const paginaFuente = paginaDe(canal.fuenteUrl);
  const vistos = new Set<string>();
  const descartados: Descartado[] = [];
  let lectura = fuente?.lectura ?? null;
  for (const d of canal.descartados) {
    const pagina = paginaDe(d.valor);
    const clave = pagina ?? d.valor.trim().toLowerCase();
    if (clave === '' || clave === correo || (pagina !== null && pagina === formulario) || vistos.has(clave)) continue;
    vistos.add(clave);
    if (pagina !== null && pagina === paginaFuente) {
      if (fuente) lectura ??= LECTURAS.find(l => d.motivo === motivoFuente(l, fuente.revisadaEl)) ?? null;
      continue;
    }
    descartados.push({ valor: valorLlano(d.valor).slice(0, 200), motivo: motivoLlano(d) });
  }
  const nota: Descartado[] = fuente && lectura && canal.fuenteUrl
    ? [{ valor: canal.fuenteUrl.slice(0, 200), motivo: motivoFuente(lectura, fuente.revisadaEl) }]
    : [];
  return { ...canal, descartados: [...nota, ...descartados].slice(0, 3) };
}

/** Con un canal del directorio: qué pasó con su página fuente en esta corrida. null si no se intentó abrir. */
export function lecturaDeLaFuente(canal: CanalReclamo, tienda: string, pais: Pais): LecturaFuente | null {
  const respaldo = buscarTienda(tienda, pais)?.respaldo ?? null;
  const paginaFuente = paginaDe(canal.fuenteUrl);
  if (canal.origen !== 'directorio' || !respaldo || paginaFuente === null) return null;
  const nota = canal.descartados.find(d => paginaDe(d.valor) === paginaFuente);
  return nota ? LECTURAS.find(l => nota.motivo === motivoFuente(l, respaldo.verificadoEl)) ?? null : null;
}

/**
 * Canal de respaldo: el del directorio, si la tienda lo tiene; si no, `no_encontrado`
 * (la carta se entrega para llevarla). Nunca falla. La fuente es la que registra el directorio,
 * nunca una página de esta corrida, y los descartados pasan por `depurarDescartados`.
 * `lecturaFuente` es el resultado real de `leerPagina` sobre la página fuente; sin él (null) la fuente
 * no se agrega a los descartados. Es idempotente: volver a pasar por aquí un canal del directorio
 * conserva la nota de su página fuente.
 */
export function canalDeRespaldo(
  tienda: string, pais: Pais, descartados: readonly Descartado[] = [], lecturaFuente: LecturaFuente | null = null,
): CanalReclamo {
  const respaldo = buscarTienda(tienda, pais)?.respaldo ?? null;
  if (!respaldo) return depurarDescartados({ ...SIN_CANAL, descartados: [...descartados] });
  return depurarDescartados({
    tipo: 'correo',
    correo: respaldo.correo,
    urlFormulario: null,
    nombreCanal: respaldo.nombreCanal,
    fuenteUrl: respaldo.fuenteUrl || null,
    fuenteTitulo: null,
    verificado: true,
    origen: 'directorio',
    descartados: [...descartados],
    notas: null,
  }, { revisadaEl: respaldo.verificadoEl, lectura: lecturaFuente });
}

function dominioDe(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function enDominios(host: string | null, dominios: readonly string[]): boolean {
  return host !== null && dominios.some(d => host === d || host.endsWith(`.${d}`));
}

/**
 * Comprueba el canal del agente Detective. Solo se acepta un canal «por búsqueda» si viene
 * verificado y su fuente (y el formulario, si lo hay) está en un dominio oficial de la tienda.
 * Un canal «del directorio» se reemplaza siempre por el del directorio real. En cualquier otro
 * caso se usa el respaldo, y el candidato no confirmado pasa a `descartados`. Ningún descartado
 * puede ser igual al canal final ni a su fuente: `depurarDescartados` lo garantiza en todas las salidas.
 */
export function comprobarCanal(propuesto: unknown, tienda: string, pais: Pais): CanalReclamo {
  const leido = CanalReclamo.safeParse(propuesto);
  if (!leido.success) return canalDeRespaldo(tienda, pais);
  const c = leido.data;
  const conocida = buscarTienda(tienda, pais);
  if (!conocida || c.tipo === 'no_encontrado' || c.origen === 'directorio') return canalDeRespaldo(tienda, pais, c.descartados);

  const fuenteOficial = enDominios(dominioDe(c.fuenteUrl), conocida.dominios);
  const formularioOficial = c.tipo !== 'formulario' || enDominios(dominioDe(c.urlFormulario), conocida.dominios);
  if (c.origen === 'busqueda' && c.verificado && fuenteOficial && formularioOficial) return depurarDescartados(c);

  const candidato = c.correo ?? c.urlFormulario;
  const descartados: Descartado[] = [
    ...(candidato ? [{ valor: candidato.slice(0, 200), motivo: 'No pudimos confirmarlo en el sitio oficial de la tienda.' }] : []),
    ...c.descartados,
  ];
  return canalDeRespaldo(tienda, pais, descartados);
}

export { dominioDe };
