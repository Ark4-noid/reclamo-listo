// Comprobaciones y respaldos que el orquestador aplica al resultado de cada agente
// (docs/spec/03-agentes.md §6). El modelo propone; el código comprueba. Todo es código puro.
import {
  AnalisisDerecho, CanalReclamo,
  type Fecha, type Hechos, type NormaId, type Pais, type Relato,
} from '@/contracts';
import { REGLA_DE_PAIS, buscarTienda, motivoNoPermitida, plazo } from '@/legal';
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
 * Canal de respaldo: el del directorio, si la tienda lo tiene; si no, `no_encontrado`
 * (la carta se entrega para llevarla). Nunca falla.
 */
export function canalDeRespaldo(tienda: string, pais: Pais, descartados: readonly Descartado[] = []): CanalReclamo {
  const respaldo = buscarTienda(tienda, pais)?.respaldo ?? null;
  const vistos = descartados.slice(0, 3);
  if (!respaldo) return { ...SIN_CANAL, descartados: vistos };
  return {
    tipo: 'correo',
    correo: respaldo.correo,
    urlFormulario: null,
    nombreCanal: respaldo.nombreCanal,
    fuenteUrl: respaldo.fuenteUrl,
    fuenteTitulo: null,
    verificado: true,
    origen: 'directorio',
    descartados: vistos,
    notas: null,
  };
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
 * caso se usa el respaldo, y el candidato no confirmado pasa a `descartados`.
 */
export function comprobarCanal(propuesto: unknown, tienda: string, pais: Pais): CanalReclamo {
  const leido = CanalReclamo.safeParse(propuesto);
  if (!leido.success) return canalDeRespaldo(tienda, pais);
  const c = leido.data;
  const conocida = buscarTienda(tienda, pais);
  if (!conocida || c.tipo === 'no_encontrado' || c.origen === 'directorio') return canalDeRespaldo(tienda, pais, c.descartados);

  const fuenteOficial = enDominios(dominioDe(c.fuenteUrl), conocida.dominios);
  const formularioOficial = c.tipo !== 'formulario' || enDominios(dominioDe(c.urlFormulario), conocida.dominios);
  if (c.origen === 'busqueda' && c.verificado && fuenteOficial && formularioOficial) return c;

  const candidato = c.correo ?? c.urlFormulario;
  const descartados: Descartado[] = [
    ...(candidato ? [{ valor: candidato.slice(0, 200), motivo: 'No pudimos confirmarlo en el sitio oficial de la tienda.' }] : []),
    ...c.descartados,
  ];
  return canalDeRespaldo(tienda, pais, descartados);
}

export { dominioDe };
