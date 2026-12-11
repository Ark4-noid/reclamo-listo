// Registro de ejemplo del módulo «Cancela a tiempo» (docs/spec/suscripciones/05-video.md, sección 2).
// Es lo que produce el orquestador falso y el resultado esperado del orquestador real sobre demo/suscripcion.
// Cine Demo es un servicio ficticio: no existe.
import {
  PARRAFO_SOLICITUD,
  type Aviso, type CanalCancelacion, type CodigoError, type DatosSuscripcion, type Decision, type Fecha,
  type LecturaSuscripcion, type Persona, type SolicitudCancelacion, type Suscripcion,
} from '@/contracts';
import { ERRORES } from '@/contracts';
import { diasEntre, fechaLarga, monto, sumarDias } from '@/lib/fechas';
import { HOY_DEMO, PERSONA_EJEMPLO } from './casoEjemplo';

export const SERVICIO_EJEMPLO = 'Cine Demo';
export const PLAN_EJEMPLO = 'Estándar';
export const MONTO_EJEMPLO = 149;
export const DIAS_PRUEBA_EJEMPLO = 7;

/** Dominio fijo de las páginas del servicio ficticio. Es una constante: también lo lee una vista previa. */
export const DOMINIO_CINE_DEMO = 'reclamo-listo-omega.vercel.app';
const BASE_CINE_DEMO = `https://${DOMINIO_CINE_DEMO}/demo/cine-demo`;
export const URL_AYUDA_CINE_DEMO = `${BASE_CINE_DEMO}/ayuda`;
export const URL_CANCELAR_CINE_DEMO = `${BASE_CINE_DEMO}/cancelar`;
export const URL_PAUSAR_CINE_DEMO = `${BASE_CINE_DEMO}/pausar`;

export const ID_SUSCRIPCION_EJEMPLO = 'sus_ejemplo_mx_000001';

/** 09:00 de México del día anterior al cobro. México no cambia de hora desde 2022: son las 15:00 UTC. */
export function instanteRealAviso(fechaCobro: Fecha): string {
  return `${sumarDias(fechaCobro, -1)}T15:00:00.000Z`;
}

export function lecturaEjemplo(hoy: Fecha = HOY_DEMO): LecturaSuscripcion {
  return {
    legible: true,
    servicio: SERVICIO_EJEMPLO,
    plan: PLAN_EJEMPLO,
    monto: MONTO_EJEMPLO,
    fechaInicio: hoy,
    diasPrueba: DIAS_PRUEBA_EJEMPLO,
    fechaCobro: sumarDias(hoy, DIAS_PRUEBA_EJEMPLO),
    confianza: 'alta',
    observaciones: null,
  };
}

/** Con `fechaCobroManual` manda la fecha de la persona; si no, la de la captura. */
export function datosEjemplo(hoy: Fecha = HOY_DEMO, fechaCobroManual: Fecha | null = null): DatosSuscripcion {
  return {
    servicio: SERVICIO_EJEMPLO,
    plan: PLAN_EJEMPLO,
    monto: MONTO_EJEMPLO,
    moneda: 'MXN',
    fechaInicio: hoy,
    diasPrueba: DIAS_PRUEBA_EJEMPLO,
    fechaCobro: fechaCobroManual ?? sumarDias(hoy, DIAS_PRUEBA_EJEMPLO),
    fechaCobroOrigen: fechaCobroManual ? 'persona' : 'captura',
    discrepancias: [],
  };
}

export const CANAL_CANCELACION: CanalCancelacion = {
  tipo: 'pagina',
  urlCancelacion: URL_CANCELAR_CINE_DEMO,
  pasos: [
    'Entra a tu cuenta y abre «Membresía».',
    'Toca «Cancelar membresía».',
    'Confirma con «Finalizar cancelación».',
  ],
  pasosVerificados: true,
  fuenteUrl: URL_AYUDA_CINE_DEMO,
  fuenteTitulo: 'Cine Demo · Centro de ayuda',
  verificado: true,
  origen: 'pagina',
  demostracion: true,
  descartados: [{ valor: URL_PAUSAR_CINE_DEMO, motivo: 'Pausa la membresía; no la cancela.' }],
};

/** La misma solicitud que arma la plantilla (02-agentes-y-contratos.md, sección 4). */
export function solicitudEjemplo(datos: DatosSuscripcion, persona: Persona | null = PERSONA_EJEMPLO, hoy: Fecha = HOY_DEMO): SolicitudCancelacion {
  const plan = datos.plan ? `, plan ${datos.plan}` : '';
  const importe = datos.monto !== null ? ` de ${monto(datos.monto, 'MXN')}` : '';
  return {
    asunto: `Solicitud de cancelación de mi suscripción a ${datos.servicio}`,
    destinatario: `Atención a clientes de ${datos.servicio}`,
    bloqueDatos: `Tengo una suscripción a ${datos.servicio}${plan}. Su cobro automático${importe} tiene fecha ${fechaLarga(datos.fechaCobro)}.`,
    parrafoSolicitud: PARRAFO_SOLICITUD,
    correoContacto: persona?.correo ?? null,
    fecha: hoy,
    origen: 'plantilla',
  };
}

/** Asunto del correo de aviso: usa la fecha, no «mañana», para que valga aunque salga adelantado o tarde. */
export function asuntoAvisoEjemplo(datos: DatosSuscripcion): string {
  const importe = datos.monto !== null ? ` ${monto(datos.monto, 'MXN')}` : '';
  return `${datos.servicio} te cobra${importe} el ${fechaLarga(datos.fechaCobro)}`;
}

export type OpcionesAvisoEjemplo = {
  id: string;
  datos: DatosSuscripcion;
  persona: Persona;
  hoy: Fecha;
  /** Instante en que cierra la corrida. */
  cierre: Date;
  /** FOLLOWUP_SECONDS. */
  segundosAviso?: number;
  /** false = el correo de la persona no está permitido: `correo` queda en null. */
  correoPermitido?: boolean;
};

/** El aviso con la regla del instante único (02-agentes-y-contratos.md, sección 5). */
export function avisoEjemplo(o: OpcionesAvisoEjemplo): Aviso {
  const dias = diasEntre(o.hoy, o.datos.fechaCobro);
  const cierre = o.cierre.toISOString();
  const inmediato = dias <= 1;
  const instanteReal = inmediato ? cierre : instanteRealAviso(o.datos.fechaCobro);
  const adelantado = !inmediato && o.segundosAviso !== undefined;
  const instante = adelantado ? new Date(o.cierre.getTime() + o.segundosAviso! * 1000).toISOString() : instanteReal;
  return {
    instante,
    instanteReal,
    adelantado,
    segundosAdelanto: adelantado ? o.segundosAviso! : null,
    programado: Date.parse(instante) > o.cierre.getTime(),
    para: o.persona.correo,
    asunto: asuntoAvisoEjemplo(o.datos),
    correo: o.correoPermitido === false
      ? null
      : { estado: 'pendiente', clave: `aviso-sus:${o.id}`, idProveedor: null, en: null },
  };
}

export type OpcionesResultadoEjemplo = Partial<Omit<OpcionesAvisoEjemplo, 'datos' | 'persona'>> & { persona?: Persona | null; fechaCobroManual?: Fecha | null };

/** Todo lo que la corrida deja en el registro al terminar bien. */
export function resultadoSuscripcionEjemplo(o: OpcionesResultadoEjemplo = {}) {
  const hoy = o.hoy ?? HOY_DEMO;
  const persona = o.persona === undefined ? PERSONA_EJEMPLO : o.persona;
  const datos = datosEjemplo(hoy, o.fechaCobroManual ?? null);
  return {
    lectura: lecturaEjemplo(hoy),
    datos,
    canal: CANAL_CANCELACION,
    solicitud: solicitudEjemplo(datos, persona, hoy),
    aviso: persona ? avisoEjemplo({
      id: o.id ?? ID_SUSCRIPCION_EJEMPLO,
      datos,
      persona,
      hoy,
      cierre: o.cierre ?? new Date('2026-12-12T15:00:40.000Z'),
      segundosAviso: o.segundosAviso,
      correoPermitido: o.correoPermitido,
    }) : null,
  } satisfies Partial<Suscripcion>;
}

/**
 * Registro completo en `vigilando`, recién cerrada la corrida, con valores fijos: cobro el 19-12-2026
 * y aviso real el 18-12-2026 a las 09:00 de México. Sirve para pruebas y para la interfaz.
 */
export function suscripcionEjemplo(cambios: Partial<Suscripcion> = {}): Suscripcion {
  return {
    id: ID_SUSCRIPCION_EJEMPLO,
    creadoEn: '2026-12-12T15:00:00.000Z',
    actualizadoEn: '2026-12-12T15:00:40.000Z',
    venceEn: '2027-01-26T15:00:00.000Z',
    estado: 'vigilando',
    runId: 'run_ejemplo',
    corridas: 1,
    persona: PERSONA_EJEMPLO,
    fechaCobroManual: null,
    ...resultadoSuscripcionEjemplo(),
    decision: null,
    error: null,
    ...cambios,
  };
}

/** El mismo registro con el tiempo adelantado para la demo (FOLLOWUP_SECONDS = 60). */
export function suscripcionEjemploAdelantada(cambios: Partial<Suscripcion> = {}): Suscripcion {
  return suscripcionEjemplo({ ...resultadoSuscripcionEjemplo({ segundosAviso: 60 }), ...cambios });
}

export function suscripcionEjemploPreparada(cambios: Partial<Suscripcion> = {}): Suscripcion {
  return suscripcionEjemplo({
    ...resultadoSuscripcionEjemplo({ persona: null }),
    estado: 'preparada', persona: null, aviso: null, ...cambios,
  });
}

/** Ya llegó el instante: el aviso salió y la persona tiene que decidir. */
export function suscripcionEjemploTocaDecidir(cambios: Partial<Suscripcion> = {}): Suscripcion {
  const base = suscripcionEjemplo();
  return suscripcionEjemplo({
    estado: 'toca_decidir',
    actualizadoEn: '2026-12-18T15:00:05.000Z',
    aviso: {
      ...base.aviso!,
      correo: { estado: 'hecho', clave: `aviso-sus:${base.id}`, idProveedor: 'falso_1', en: '2026-12-12T15:00:41.000Z' },
    },
    ...cambios,
  });
}

/** La persona tocó «Cancelar» y la solicitud salió al buzón de demostración. */
export function suscripcionEjemploEnviada(cambios: Partial<Suscripcion> = {}): Suscripcion {
  const base = suscripcionEjemploTocaDecidir();
  const decision: Decision = {
    opcion: 'cancelar',
    en: '2026-12-18T15:05:00.000Z',
    para: 'buzon-demo@reclamolisto.test',
    asunto: base.solicitud!.asunto,
    correo: { estado: 'hecho', clave: `cancelacion:${base.id}`, idProveedor: 'falso_2', en: '2026-12-18T15:05:01.000Z' },
  };
  return suscripcionEjemploTocaDecidir({ estado: 'solicitud_enviada', actualizadoEn: '2026-12-18T15:05:01.000Z', decision, ...cambios });
}

/** La persona tocó «Mantener»: no se envía nada. */
export function suscripcionEjemploMantenida(cambios: Partial<Suscripcion> = {}): Suscripcion {
  return suscripcionEjemploTocaDecidir({
    estado: 'mantenida',
    actualizadoEn: '2026-12-18T15:05:00.000Z',
    decision: { opcion: 'mantener', en: '2026-12-18T15:05:00.000Z', para: null, asunto: null, correo: null },
    ...cambios,
  });
}

/** Registro cuya corrida terminó en error. Con `FALTA_FECHA_COBRO` la pantalla pide la fecha. */
export function suscripcionEjemploError(codigo: CodigoError = 'FALTA_FECHA_COBRO', cambios: Partial<Suscripcion> = {}): Suscripcion {
  const conLectura = codigo !== 'CAPTURA_ILEGIBLE';
  return suscripcionEjemplo({
    estado: 'error',
    runId: 'run_ejemplo',
    lectura: conLectura ? { ...lecturaEjemplo(), fechaCobro: null, fechaInicio: null, diasPrueba: null } : null,
    datos: null,
    canal: null,
    solicitud: null,
    aviso: null,
    error: { codigo, mensaje: ERRORES[codigo].texto, agente: codigo === 'CAPTURA_ILEGIBLE' ? 'lector' : 'coordinador' },
    ...cambios,
  });
}
