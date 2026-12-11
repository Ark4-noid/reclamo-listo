import { ErrorReclamo, type Caso, type RespuestasDatos, type TipoCaso } from '@/contracts';

export type DatoFaltante = { campo: keyof RespuestasDatos; pregunta: string };

/** Punto estable de R17. Los módulos de C7/C8/C9 declaran sus propios datos faltantes. */
export interface ModuloTipo {
  tipo: TipoCaso;
  datosFaltantes(caso: Caso): DatoFaltante[];
}

export function crearRegistroTipos(modulos: readonly ModuloTipo[]): ReadonlyMap<TipoCaso, ModuloTipo> {
  const registro = new Map<TipoCaso, ModuloTipo>();
  for (const modulo of modulos) {
    if (registro.has(modulo.tipo)) throw new Error(`El tipo ${modulo.tipo} ya está registrado`);
    registro.set(modulo.tipo, modulo);
  }
  return registro;
}

/** La ruta puede mostrar las preguntas antes de adquirir la corrida o gastar su presupuesto. */
export function datosFaltantes(caso: Caso, modulo: ModuloTipo): DatoFaltante[] {
  if (caso.tipo !== modulo.tipo) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  return modulo.datosFaltantes(caso);
}

export function exigirDatosCompletos(caso: Caso, modulo: ModuloTipo): void {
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

// Metadatos iniciales para C2a. C7/C8/C9 reemplazan su módulo al conectar la implementación.
const REGISTRO = new Map(crearRegistroTipos([
  ...(['defecto', 'retracto'] as const).map(tipo => ({ tipo, datosFaltantes: (c: Caso): DatoFaltante[] =>
    c.relatoEscrito || c.tieneAudio || c.relato ? [] : [{ campo: 'relato', pregunta: '¿Qué pasó con tu compra?' }] })),
  { tipo: 'plazos', datosFaltantes: () => [] },
  { tipo: 'vuelo', datosFaltantes: datosDeVuelo },
  { tipo: 'cobro', datosFaltantes: (c): DatoFaltante[] => c.respuestas.reconoceComercio || c.cobro
    ? [] : [{ campo: 'reconoceComercio', pregunta: '¿Le compraste algo a este comercio?' }] },
]));

export function obtenerModuloTipo(tipo: TipoCaso): ModuloTipo {
  const modulo = REGISTRO.get(tipo);
  if (!modulo) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  return modulo;
}

/** Registro explícito al cargar un módulo; sustituye los metadatos iniciales de ese tipo. */
export function registrarModuloTipo(modulo: ModuloTipo): void {
  REGISTRO.set(modulo.tipo, modulo);
}
