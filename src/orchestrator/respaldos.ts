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

/** Una dirección web reducida a sitio y ruta, sin consulta, fragmento ni barra final. null si no es una dirección. */
function paginaDe(valor: string | null): string | null {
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

/** Motivo de la página fuente del directorio cuando esta corrida no la pudo leer: no contradice al canal. */
export function motivoFuenteSinLeer(revisadaEl: Fecha): string {
  return `Hoy no pudimos leerla de forma automática. El dato viene de nuestra revisión del ${fechaLarga(revisadaEl)}.`;
}

/**
 * Regla del canal: un descartado nunca es el canal final. Quita de `descartados` el correo y el
 * formulario elegidos y la página que el canal da como fuente (mismo sitio y ruta), junta los
 * repetidos y deja los motivos en lenguaje llano. Se aplica a todo canal que sale de este módulo.
 *
 * Con el respaldo del directorio (`fuenteRevisadaEl`), la página fuente que el Detective intentó
 * abrir se conserva, primera, con un motivo que dice de dónde viene el dato.
 */
export function depurarDescartados(canal: CanalReclamo, fuenteRevisadaEl: Fecha | null = null): CanalReclamo {
  const correo = canal.correo?.trim().toLowerCase() ?? null;
  const formulario = paginaDe(canal.urlFormulario);
  const fuente = paginaDe(canal.fuenteUrl);
  const vistos = new Set<string>();
  const descartados: Descartado[] = [];
  let fuenteSinLeer: Descartado | null = null;
  for (const d of canal.descartados) {
    const pagina = paginaDe(d.valor);
    const clave = pagina ?? d.valor.trim().toLowerCase();
    if (clave === '' || clave === correo || (pagina !== null && pagina === formulario) || vistos.has(clave)) continue;
    vistos.add(clave);
    if (pagina !== null && pagina === fuente) {
      if (fuenteRevisadaEl) fuenteSinLeer = { valor: valorLlano(d.valor).slice(0, 200), motivo: motivoFuenteSinLeer(fuenteRevisadaEl) };
      continue;
    }
    descartados.push({ valor: valorLlano(d.valor).slice(0, 200), motivo: motivoLlano(d) });
  }
  return { ...canal, descartados: [...(fuenteSinLeer ? [fuenteSinLeer] : []), ...descartados].slice(0, 3) };
}

/** true si el canal viene del directorio y su página fuente no se pudo leer en esta corrida. */
export function fuenteDelDirectorioSinLeer(canal: CanalReclamo): boolean {
  const fuente = paginaDe(canal.fuenteUrl);
  return canal.origen === 'directorio' && fuente !== null && canal.descartados.some(d => paginaDe(d.valor) === fuente);
}

/**
 * Canal de respaldo: el del directorio, si la tienda lo tiene; si no, `no_encontrado`
 * (la carta se entrega para llevarla). Nunca falla. La fuente es la que registra el directorio,
 * nunca una página de esta corrida, y los descartados pasan por `depurarDescartados`. Es idempotente:
 * volver a pasar por aquí un canal del directorio conserva la nota de su página fuente.
 */
export function canalDeRespaldo(tienda: string, pais: Pais, descartados: readonly Descartado[] = []): CanalReclamo {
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
  }, respaldo.verificadoEl);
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
