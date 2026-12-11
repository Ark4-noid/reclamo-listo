import { ErrorReclamo, type Caso, type TipoCaso } from '@/contracts';
import type { DatosTipo, DatoFaltante, ModuloTipo } from './contrato';
import { moduloDefecto } from './defecto';
import { moduloCobro } from './cobro';
import { resumenDefecto } from './defecto/resumen';
import { moduloPlazos } from './plazos';
import { moduloVuelo } from '@/services/vuelos/modulo';
export type { DatosTipo, DatoFaltante, ModuloTipo, ContextoTipo, ResultadoTipo, DocumentoTipo,
  EntradaPlantillaTipo, EntradaAvisosTipo, PlanAvisosTipo, ContenidoAvisoTipo, TiemposEtapa,
  CambiosCorrida, AgentesModulo, EventoProgreso } from './contrato';
const PENDIENTES = new WeakSet<ModuloTipo>();

export function crearRegistroTipos<T extends DatosTipo>(modulos: readonly T[]): ReadonlyMap<TipoCaso, T> {
  const registro = new Map<TipoCaso, T>();
  for (const modulo of modulos) {
    if (registro.has(modulo.tipo)) throw new Error(`El tipo ${modulo.tipo} ya está registrado`);
    registro.set(modulo.tipo, modulo);
  }
  return registro;
}

/** La ruta puede mostrar las preguntas antes de adquirir la corrida o gastar su presupuesto. */
export function datosFaltantes(caso: Caso, modulo: DatosTipo): DatoFaltante[] {
  if (caso.tipo !== modulo.tipo) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  return modulo.datosFaltantes(structuredClone(caso));
}

export function exigirDatosCompletos(caso: Caso, modulo: DatosTipo): void {
  if (datosFaltantes(caso, modulo).length > 0) throw new ErrorReclamo('FALTAN_DATOS');
}

function datosDeVuelo(c: Caso): DatoFaltante[] {
  const r = c.respuestas;
  const s = c.vuelo?.situacion;
  const faltan: DatoFaltante[] = [];
  if (!(r.precioBoleto ?? c.vuelo?.precioBoleto ?? s?.precioBoleto)) faltan.push({ campo: 'precioBoleto', pregunta: '¿Cuánto pagaste por el boleto?' });
  const cancelacion = r.tipoVuelo === 'cancelacion' || s?.tipo === 'cancelacion';
  const minutos = r.minutosRetraso ?? s?.minutosRetraso;
  if (!cancelacion && minutos == null) faltan.push({ campo: 'minutosRetraso', pregunta: '¿Cuánto se retrasó tu vuelo?' });
  if (!(r.causa ?? s?.causa)) faltan.push({ campo: 'causa', pregunta: '¿Qué causa te dio la aerolínea?' });
  const eleccion = r.eleccion ?? s?.eleccion;
  if ((cancelacion || minutos == null || minutos > 240) && (!eleccion || eleccion === 'no_eligio')) {
    faltan.push({ campo: 'eleccion', pregunta: '¿Qué prefieres?' });
  }
  return faltan;
}

/** Los metadatos no habilitan una función cuya implementación aún no se registró. */
type MetadatosTipo = DatosTipo & Pick<ModuloTipo, 'conservaImagen' | 'adjuntaImagen'>;
function pendiente(datos: MetadatosTipo): ModuloTipo {
  const noDisponible = (): never => { throw new ErrorReclamo('CAMINO_NO_DISPONIBLE'); };
  const modulo: ModuloTipo = { ...datos, procesar: async () => noDisponible(), validarCarta: noDisponible,
    cartaDePlantilla: noDisponible, documento: noDisponible, avisos: moduloDefecto.avisos,
    resumen: resumenDefecto, escalamiento: noDisponible };
  PENDIENTES.add(modulo);
  return Object.freeze(modulo);
}

// C7/C8/C9 entregan su archivo y una línea registrarModuloTipo(modulo).
const REGISTRO = new Map([...crearRegistroTipos<MetadatosTipo>([
  ...(['defecto', 'retracto'] as const).map(tipo => ({ tipo, datosFaltantes: (c: Caso): DatoFaltante[] =>
    c.relatoEscrito || c.tieneAudio || c.relato ? [] : [{ campo: 'relato', pregunta: '¿Qué pasó con tu compra?' }] })),
  { tipo: 'plazos', datosFaltantes: () => [] },
  { tipo: 'vuelo', datosFaltantes: datosDeVuelo },
  { tipo: 'cobro', conservaImagen: false, adjuntaImagen: false,
    datosFaltantes: (c): DatoFaltante[] => c.respuestas.reconoceComercio || c.cobro
    ? [] : [{ campo: 'reconoceComercio', pregunta: '¿Le compraste algo a este comercio?' }] },
]).entries()].map(([tipo, datos]) => [tipo, pendiente(datos)] as const));

export function obtenerModuloTipo(tipo: TipoCaso): ModuloTipo {
  const modulo = REGISTRO.get(tipo);
  if (!modulo) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  return modulo;
}

/** Registro explícito al cargar un módulo; sustituye los metadatos iniciales de ese tipo. */
export function registrarModuloTipo(modulo: ModuloTipo): void {
  REGISTRO.set(modulo.tipo, Object.freeze(modulo));
}

export function moduloDisponible(tipo: TipoCaso): boolean { return !PENDIENTES.has(obtenerModuloTipo(tipo)); }
export function exigirModuloDisponible(tipo: TipoCaso): ModuloTipo {
  if (!moduloDisponible(tipo)) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  return obtenerModuloTipo(tipo);
}

registrarModuloTipo(moduloDefecto);
registrarModuloTipo(moduloPlazos);
registrarModuloTipo(moduloVuelo);
registrarModuloTipo(moduloCobro);
