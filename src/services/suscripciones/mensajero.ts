// Mensajero de «Cancela a tiempo»: el correo de aviso y el correo de solicitud
// (docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 5 y 6).
//
// Tres reglas sostienen todo:
//   1. `asegurarAviso`, `decidir` y `retirarAvisos` trabajan con el candado de envío tomado: nunca se cruzan.
//   2. Cada efecto se registra ANTES de ocurrir (`pendiente`, con el instante del intento) y se envía con una
//      clave de idempotencia fija y un contenido que sale solo de campos ya guardados: repetir no duplica.
//   3. Resend conserva las claves 24 horas. Pasadas 23 h de un intento de resultado incierto no se reenvía.
import {
  ESTADOS_SUSCRIPCION_FINALES, ErrorReclamo, textoSolicitud,
  type AsegurarAviso, type Aviso, type Decision, type DecidirRespuesta, type DecidirSuscripcion, type Efecto,
  type PasoDecision, type RepositorioSuscripciones, type RetirarAvisos, type ServiciosSuscripcion, type Suscripcion,
  type ValidarSolicitud,
} from '@/contracts';
import { fechaLarga, hoyEn } from '@/lib/fechas';
import { ErrorResend } from '../correo';

/** Pasada esta ventana la clave de idempotencia ya no protege de un duplicado: no se reenvía. */
export const VENTANA_REINTENTO_MS = 23 * 3_600_000;
/** Cuánto espera `decidir` el candado de envío antes de responder ENVIO_EN_CURSO. */
export const ESPERA_CANDADO_MS = 3_000;
const PAUSA_CANDADO_MS = 100;

export type OpcionesMensajeroSuscripciones = {
  /** DEMO_INBOX: a dónde va la solicitud de cancelación. */
  buzonDemo: string;
  /** ALLOWED_RECIPIENTS: si el correo de la persona está aquí, recibe copia de la solicitud. */
  permitidos: string[];
  /** NEXT_PUBLIC_BASE_URL, para el enlace del aviso. */
  urlBase: string;
  /** Defensa final antes de enviar (`validarSolicitud`, del paquete N1). La inyecta el contenedor. */
  validar?: ValidarSolicitud;
};

export type MensajeroSuscripciones = {
  asegurarAviso: AsegurarAviso;
  decidir: DecidirSuscripcion;
  retirarAvisos: RetirarAvisos;
};

/** Cuerpo del correo de aviso. Sale solo de campos ya guardados: un reintento envía exactamente lo mismo. */
export function cuerpoAvisoSuscripcion(s: Suscripcion, urlBase: string): string {
  const servicio = s.datos?.servicio ?? 'tu suscripción';
  const fecha = s.datos ? fechaLarga(s.datos.fechaCobro) : 'la fecha del cobro';
  return [
    `Hola, ${s.persona.nombre}. Tu prueba gratis de ${servicio} termina el ${fecha}. Ya dejamos lista la cancelación: tú decides.`,
    `Decidir ahora: ${urlBase}/suscripcion/${s.id}`,
    'No cancelamos nada sin ti.',
  ].join('\n\n');
}

/** Cuerpo del correo de solicitud: aviso de demostración, `textoSolicitud` y firma. */
export function cuerpoSolicitudCancelacion(s: Suscripcion): string {
  if (!s.solicitud) throw new ErrorReclamo('ESTADO_INVALIDO');
  const ficticio = s.canal?.demostracion && s.datos ? ` ${s.datos.servicio} es un servicio ficticio.` : '';
  return [
    `[Demostración de Reclamo Listo.${ficticio} Este correo se envió a un buzón de prueba.]`,
    textoSolicitud(s.solicitud),
    `${s.persona.nombre}\n${s.persona.correo}`,
  ].join('\n\n');
}

/**
 * El proveedor respondió con un rechazo definitivo: no salió (o no se canceló) nada y repetir no cambia eso.
 * Todo lo demás (sin respuesta, red, tiempo agotado, 5xx, 408, o 409 por otra petición con la misma clave)
 * es transitorio o de resultado incierto.
 */
function rechazoDefinitivo(e: unknown): boolean {
  if (e instanceof ErrorReclamo) return e.codigo === 'DESTINO_NO_PERMITIDO'; // ni siquiera se llamó al proveedor
  return e instanceof ErrorResend && e.estado !== null && e.estado >= 400 && e.estado < 500 && e.estado !== 408 && e.estado !== 409;
}

function pasosDe(s: Suscripcion): PasoDecision[] {
  const aviso = s.aviso?.correo ?? null;
  const pasos: PasoDecision[] = [{
    paso: 'aviso',
    ok: aviso?.estado !== 'pendiente',
    texto: aviso?.estado === 'cancelado' ? 'Aviso retirado' : aviso?.estado === 'hecho' ? 'El aviso ya había salido' : 'Sin aviso por retirar',
  }];
  if (s.decision?.opcion === 'cancelar') {
    const hecho = s.decision.correo?.estado === 'hecho';
    pasos.push({ paso: 'solicitud', ok: hecho, texto: hecho ? `Solicitud enviada a ${s.decision.para}` : 'Solicitud sin enviar' });
  }
  return pasos;
}

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const registrar = (que: string, e: unknown) => console.error(`[suscripciones] ${que}`, e instanceof Error ? e.message : e);

export function crearMensajeroSuscripciones(o: OpcionesMensajeroSuscripciones): MensajeroSuscripciones {
  const lista = new Set([o.buzonDemo, ...o.permitidos].map(c => c.trim().toLowerCase()));
  const permitido = (correo: string) => lista.has(correo.trim().toLowerCase());

  const soltar = (repo: RepositorioSuscripciones, id: string, candado: string) =>
    repo.soltarCandadoEnvio(id, candado).catch(e => registrar('no se pudo soltar el candado de envío', e));

  /** El mensaje del aviso, siempre igual para un mismo registro: misma clave, mismo contenido. */
  const enviarAviso = (s: Suscripcion, aviso: Aviso, correo: Efecto, deps: ServiciosSuscripcion) => deps.correo.enviar({
    para: aviso.para,
    asunto: aviso.asunto,
    texto: cuerpoAvisoSuscripcion(s, o.urlBase),
    programarPara: aviso.programado ? new Date(aviso.instante) : undefined,
    claveIdempotencia: correo.clave,
  });

  // --- asegurarAviso (sección 5) ---------------------------------------------------------------------------

  const asegurarAviso: AsegurarAviso = async (id, deps) => {
    const repo = deps.suscripciones;
    // 1. El mismo candado que usa `decidir`. Si está ocupado, otro lo está haciendo.
    let candado: string | null;
    try {
      candado = await repo.tomarCandadoEnvio(id);
    } catch (e) {
      if (e instanceof ErrorReclamo && e.codigo === 'SUSCRIPCION_NO_EXISTE') return;
      throw e;
    }
    if (candado === null) return;
    try {
      // 2. No depende del estado: actúa mientras el correo esté pendiente y no haya decisión.
      const s = await repo.leer(id);
      if (!s || s.decision || !s.aviso?.correo || s.aviso.correo.estado !== 'pendiente') return;
      const aviso = s.aviso;
      let correo: Efecto = s.aviso.correo;
      const ahora = deps.ahora();
      const guardarCorreo = (nuevo: Efecto) => repo.guardar(id, { aviso: { ...aviso, correo: nuevo } });

      // 3. Instante del primer intento, guardado ANTES de llamar al proveedor.
      if (correo.en === null) {
        correo = { ...correo, en: ahora.toISOString() };
        await guardarCorreo(correo);
      }
      // 4. Fuera de la ventana la clave ya no protege de un duplicado y no se sabe si salió: no se reenvía.
      if (ahora.getTime() - Date.parse(correo.en!) > VENTANA_REINTENTO_MS) {
        await guardarCorreo({ ...correo, estado: 'fallo' });
        return;
      }
      // 5. Mismo contenido, misma clave y el instante único.
      let idProveedor: string;
      try {
        ({ id: idProveedor } = await enviarAviso(s, aviso, correo, deps));
      } catch (e) {
        // 6. Rechazo definitivo: `fallo`. Falla transitoria: sigue `pendiente` para el siguiente intento.
        registrar('no se pudo programar el aviso', e);
        if (rechazoDefinitivo(e)) await guardarCorreo({ ...correo, estado: 'fallo' });
        return;
      }
      // `hecho` = aceptado por el proveedor, no entregado: con instante futuro sigue siendo cancelable.
      await guardarCorreo({ ...correo, estado: 'hecho', idProveedor });
      if (aviso.programado) {
        // El índice solo sirve al retroceso: si falla, el aviso ya quedó bien registrado.
        await repo.registrarAvisoProgramado(id).catch(e => registrar('no se pudo indexar el aviso programado', e));
      }
    } finally {
      await soltar(repo, id, candado);
    }
  };

  // --- decidir (sección 6) ---------------------------------------------------------------------------------

  /**
   * Paso 3: retira el aviso si todavía puede salir. Devuelve el efecto como debe guardarse.
   * Lanza CORREO_FALLO si la cancelación falla de forma transitoria: no se guarda nada y se repite.
   */
  async function retirarAviso(s: Suscripcion, aviso: Aviso, deps: ServiciosSuscripcion): Promise<Efecto | null> {
    const correo = aviso.correo;
    if (correo === null) return null;
    const futuro = Date.parse(aviso.instante) > deps.ahora().getTime();
    const puedeSalir = correo.estado === 'pendiente' || (correo.estado === 'hecho' && futuro);
    if (!puedeSalir) return correo;

    let idProveedor = correo.idProveedor;
    // Un `pendiente` con intento registrado pudo quedar programado en Resend sin que guardáramos su id
    // (la función murió entre el envío y la escritura). Dentro de la ventana, repetir el MISMO envío
    // devuelve ese id sin crear otro correo; así se puede cancelar. Solo si es programado y futuro:
    // un aviso inmediato no se repite aquí, porque saldría justo cuando la persona ya decidió.
    if (idProveedor === null && correo.estado === 'pendiente' && correo.en !== null && aviso.programado && futuro
      && deps.ahora().getTime() - Date.parse(correo.en) <= VENTANA_REINTENTO_MS) {
      try {
        ({ id: idProveedor } = await enviarAviso(s, aviso, correo, deps));
      } catch (e) {
        if (!rechazoDefinitivo(e)) throw new ErrorReclamo('CORREO_FALLO', { causa: e });
        // Rechazado: no hay nada programado con esa clave.
      }
    }
    if (idProveedor !== null) {
      try {
        await deps.correo.cancelar(idProveedor);
      } catch (e) {
        if (!rechazoDefinitivo(e)) throw new ErrorReclamo('CORREO_FALLO', { causa: e });
        // Rechazo definitivo (ya salió, ya estaba cancelado o no existe): no hay nada que cancelar.
        registrar('Resend no permitió cancelar el aviso', e);
        // Un `hecho` se deja como está. Un `pendiente` no puede quedar así con una decisión tomada.
        return correo.estado === 'hecho' ? correo : { ...correo, estado: 'cancelado', idProveedor };
      }
    }
    // Cancelado en Resend, o `pendiente` sin id: `asegurarAviso` ya no lo enviará porque habrá decisión.
    return { ...correo, estado: 'cancelado', idProveedor };
  }

  /** Pasos 5 a 7 de «Cancelar»: valida, envía la solicitud con su clave y cierra el registro. */
  async function enviarSolicitud(s: Suscripcion, deps: ServiciosSuscripcion): Promise<Suscripcion> {
    const repo = deps.suscripciones;
    const decision = s.decision;
    if (!decision?.correo || !s.solicitud || !s.datos) throw new ErrorReclamo('ESTADO_INVALIDO');
    let correo: Efecto = decision.correo;
    const guardarCorreo = (nuevo: Efecto, estado?: 'solicitud_enviada') =>
      repo.guardar(s.id, { ...(estado ? { estado } : {}), decision: { ...decision, correo: nuevo } satisfies Decision });

    if (correo.estado !== 'hecho') {
      // 5. Defensa final antes de enviar.
      const problemas = o.validar?.(s.solicitud, s.datos, hoyEn('MX', deps.ahora())) ?? [];
      if (problemas.length > 0) throw new ErrorReclamo('SOLICITUD_NO_VALIDA', { problemas });

      const ahora = deps.ahora();
      const incierto = correo.estado === 'pendiente' && correo.en !== null;
      if (incierto && ahora.getTime() - Date.parse(correo.en!) > VENTANA_REINTENTO_MS) {
        // Hubo un intento hace más de 23 h y no se sabe si salió: no se reenvía y se da por hecho.
        registrar(`solicitud incierta fuera de la ventana de idempotencia; no se reenvía (${s.id})`, '');
      } else {
        // 6. Intento nuevo (el primero, o tras un rechazo definitivo): se registra antes del efecto,
        // y su ventana cuenta desde ahora. Un `pendiente` con intento previo conserva su instante.
        if (!incierto) {
          correo = { ...correo, estado: 'pendiente', en: ahora.toISOString() };
          await guardarCorreo(correo);
        }
        try {
          const { id: idProveedor } = await deps.correo.enviar({
            para: decision.para ?? o.buzonDemo,
            cc: permitido(s.persona.correo) ? s.persona.correo : undefined,
            responderA: s.persona.correo,
            asunto: decision.asunto ?? s.solicitud.asunto,
            texto: cuerpoSolicitudCancelacion(s),
            claveIdempotencia: correo.clave,
          });
          correo = { ...correo, idProveedor };
        } catch (e) {
          // Rechazo definitivo: no salió nada → `fallo`, y el reintento vuelve a enviar.
          // Resultado incierto: sigue `pendiente` con el instante del intento.
          if (rechazoDefinitivo(e)) await guardarCorreo({ ...correo, estado: 'fallo' }).catch(() => undefined);
          throw new ErrorReclamo('CORREO_FALLO', { causa: e });
        }
      }
    }
    // 7. Correo hecho y estado final, en la misma escritura.
    return guardarCorreo({ ...correo, estado: 'hecho' }, 'solicitud_enviada');
  }

  const decidir: DecidirSuscripcion = async (id, opcion, deps): Promise<DecidirRespuesta> => {
    const repo = deps.suscripciones;
    if (!await repo.leer(id)) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');

    // Candado de envío: si está ocupado, espera hasta 3 s.
    const limite = Date.now() + ESPERA_CANDADO_MS;
    let candado = await repo.tomarCandadoEnvio(id);
    while (candado === null && Date.now() < limite) {
      await esperar(PAUSA_CANDADO_MS);
      candado = await repo.tomarCandadoEnvio(id);
    }
    if (candado === null) throw new ErrorReclamo('ENVIO_EN_CURSO');

    try {
      // 1. Relee con el candado tomado.
      let s = await repo.leer(id);
      if (!s) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
      const final = ESTADOS_SUSCRIPCION_FINALES.includes(s.estado);
      if (s.estado !== 'vigilando' && s.estado !== 'toca_decidir' && !final) throw new ErrorReclamo('ESTADO_INVALIDO');
      if (!s.aviso || !s.solicitud || !s.datos) throw new ErrorReclamo('ESTADO_INVALIDO');

      if (s.decision) {
        // 2. La opción contraria se rechaza SIEMPRE, aunque el estado todavía no sea final.
        if (s.decision.opcion !== opcion) throw new ErrorReclamo('DECISION_YA_TOMADA');
        if (final) return { suscripcion: s, pasos: pasosDe(s) };
        // Misma opción («Cancelar») a medias: continúa en el envío.
      } else {
        // 3. Retira el aviso si todavía puede salir. Si falla de forma transitoria, no se guarda nada.
        const aviso: Aviso = { ...s.aviso, correo: await retirarAviso(s, s.aviso, deps) };
        // 4. Congela la opción antes de cualquier efecto, en la misma escritura que deja el aviso retirado.
        const en = deps.ahora().toISOString();
        if (opcion === 'mantener') {
          s = await repo.guardar(id, { aviso, estado: 'mantenida', decision: { opcion, en, para: null, asunto: null, correo: null } });
          return { suscripcion: s, pasos: pasosDe(s) };
        }
        s = await repo.guardar(id, {
          aviso,
          decision: {
            opcion, en, para: o.buzonDemo, asunto: s.solicitud.asunto,
            correo: { estado: 'pendiente', clave: `cancelacion:${id}`, idProveedor: null, en: null },
          },
        });
      }

      s = await enviarSolicitud(s, deps);
      return { suscripcion: s, pasos: pasosDe(s) };
    } finally {
      await soltar(repo, id, candado);
    }
  };

  // --- retirarAvisos (retroceso; sección 9) ----------------------------------------------------------------

  const retirarAvisos: RetirarAvisos = async (deps) => {
    const repo = deps.suscripciones;
    let cancelados = 0;
    const fallidos: string[] = [];
    for (const id of await repo.listarAvisosProgramados()) {
      let candado: string | null = null;
      try {
        // El mismo candado: no se cruza con una decisión ni con `asegurarAviso` en curso.
        candado = await repo.tomarCandadoEnvio(id);
        if (candado === null) {
          fallidos.push(id);
          continue;
        }
        const s = await repo.leer(id);
        const correo = s?.aviso?.correo;
        if (!s?.aviso || !correo || correo.estado !== 'hecho' || !correo.idProveedor) continue;
        if (Date.parse(s.aviso.instante) <= deps.ahora().getTime()) continue; // ya salió: no se toca
        await deps.correo.cancelar(correo.idProveedor);
        await repo.guardar(id, { aviso: { ...s.aviso, correo: { ...correo, estado: 'cancelado' } } });
        cancelados += 1;
      } catch (e) {
        if (e instanceof ErrorReclamo && e.codigo === 'SUSCRIPCION_NO_EXISTE') continue; // el registro ya venció
        registrar(`no se pudo retirar el aviso de ${id}`, e);
        fallidos.push(id);
      } finally {
        if (candado !== null) await soltar(repo, id, candado);
      }
    }
    return { cancelados, fallidos };
  };

  return { asegurarAviso, decidir, retirarAvisos };
}
