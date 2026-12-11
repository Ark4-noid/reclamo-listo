// Mensajero de «Cancela a tiempo»: el correo de aviso y el correo de solicitud
// (docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 5 y 6).
//
// Reglas que sostienen todo:
//   1. `asegurarAviso`, `decidir` y `retirarAvisos` trabajan con el candado de envío tomado, y toda escritura
//      va condicionada a seguir teniéndolo: quien lo perdió por vencimiento no pisa lo que escribió el siguiente.
//   2. Cada efecto se registra ANTES de ocurrir (`pendiente`, con el instante del intento) y se envía con una
//      clave de idempotencia fija y un contenido que sale solo de campos ya guardados: repetir no duplica.
//   3. Resend conserva las claves 24 horas. Pasadas 23 h de un intento de resultado incierto no se reenvía.
//   4. La incertidumbre no se borra sin pruebas. Un intento que pudo ser aceptado sigue `pendiente` con su
//      instante original aunque un reintento posterior sea rechazado; `fallo` se guarda solo cuando se sabe
//      que ningún intento pudo ser aceptado, o cuando ya no queda nada que cancelar.
//   5. No se cierra una decisión mientras un aviso futuro pueda seguir programado ni mientras una llamada de
//      envío siga en vuelo (la marca de envío en vuelo sobrevive al candado). Única excepción: si el proveedor
//      rechaza la cancelación de forma definitiva (por ejemplo, una clave sin permiso), repetirla no cambia
//      nada. La decisión sigue y el aviso queda marcado `sinCancelar`: el registro no dice que se retiró.
import {
  ESTADOS_SUSCRIPCION_FINALES, ErrorReclamo, textoSolicitud,
  type AsegurarAviso, type Aviso, type Decision, type DecidirRespuesta, type DecidirSuscripcion, type Efecto,
  type PasoDecision, type RepositorioSuscripciones, type RetirarAvisos, type ServiciosSuscripcion, type Suscripcion,
  type ValidarSolicitud,
} from '@/contracts';
import { fechaLarga, hoyEn } from '@/lib/fechas';
import { conBotonesSuscripcion, htmlAvisoSuscripcion } from '@/services/acciones/botones';
import { ErrorResend, cancelacionRechazada } from '../correo';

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
  if (!s.persona) throw new ErrorReclamo('FALTA_PERSONA');
  const servicio = s.datos?.servicio ?? 'tu suscripción';
  const fecha = s.datos ? fechaLarga(s.datos.fechaCobro) : 'la fecha del cobro';
  // C6: «Cancelar» · «Mantener», después del saludo. Sin ACTION_TOKEN_SECRET el texto queda igual (R9).
  return conBotonesSuscripcion([
    `Hola, ${s.persona.nombre}. Tu prueba gratis de ${servicio} termina el ${fecha}. Ya dejamos lista la cancelación: tú decides.`,
    `Decidir ahora: ${urlBase}/suscripcion/${s.id}`,
    'No cancelamos nada sin ti.',
  ].join('\n\n'), s, urlBase);
}

/** Cuerpo del correo de solicitud: aviso de demostración, `textoSolicitud` y firma. */
export function cuerpoSolicitudCancelacion(s: Suscripcion): string {
  if (!s.solicitud || !s.persona) throw new ErrorReclamo('ESTADO_INVALIDO');
  const ficticio = s.canal?.demostracion && s.datos ? ` ${s.datos.servicio} es un servicio ficticio.` : '';
  return [
    `[Demostración de Reclamo Listo.${ficticio} Este correo se envió a un buzón de prueba.]`,
    textoSolicitud(s.solicitud),
    `${s.persona.nombre}\n${s.persona.correo}`,
  ].join('\n\n');
}

/**
 * ESTE intento de envío fue rechazado con certeza: el proveedor no aceptó nada. No dice nada de intentos
 * anteriores. Sin respuesta, red, 5xx, 408, 409 (otra petición con la misma clave) y 429 (límite de ritmo)
 * son transitorios o de resultado incierto.
 */
function envioRechazado(e: unknown): boolean {
  if (e instanceof ErrorReclamo) return e.codigo === 'DESTINO_NO_PERMITIDO'; // ni siquiera se llamó al proveedor
  return e instanceof ErrorResend && e.estado !== null && e.estado >= 400 && e.estado < 500
    && e.estado !== 408 && e.estado !== 409 && e.estado !== 429;
}

/**
 * Al cancelar, la única respuesta que prueba que no queda nada programado es que el correo no existe (404).
 * Cualquier otro error (límite de ritmo, autenticación, permisos, validación, red) deja el aviso programado:
 * si es transitorio se reintenta; si es definitivo (`cancelacionRechazada`), el aviso queda `sinCancelar`.
 */
const avisoNoExiste = (e: unknown): boolean => e instanceof ErrorResend && e.estado === 404;

/** Resultado de retirar un aviso. `sinCancelar`: el proveedor rechazó la cancelación de forma definitiva. */
type AvisoRetirado = { correo: Efecto | null; sinCancelar: boolean };

const esCodigo = (e: unknown, codigo: string): boolean => e instanceof ErrorReclamo && e.codigo === codigo;

function pasosDe(s: Suscripcion): PasoDecision[] {
  const aviso = s.aviso?.correo ?? null;
  const pasos: PasoDecision[] = [{
    paso: 'aviso',
    ok: aviso?.estado !== 'pendiente' && !s.aviso?.sinCancelar,
    texto: s.aviso?.sinCancelar ? 'No pudimos retirar el aviso programado'
      : aviso?.estado === 'cancelado' ? 'Aviso retirado' : aviso?.estado === 'hecho' ? 'El aviso ya había salido' : 'Sin aviso por retirar',
  }];
  if (s.decision?.opcion === 'cancelar') {
    const hecho = s.decision.correo?.estado === 'hecho';
    pasos.push({ paso: 'solicitud', ok: hecho, texto: hecho ? `Solicitud enviada a ${s.decision.para}` : 'Solicitud sin enviar' });
  }
  return pasos;
}

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const registrar = (que: string, e: unknown) => console.error(`[suscripciones] ${que}`, e instanceof Error ? e.message : e);

/** Escribe solo si el candado de envío sigue siendo de `candado`. Si no, lanza ENVIO_EN_CURSO. */
const escribir = (repo: RepositorioSuscripciones, id: string, candado: string, cambios: Partial<Suscripcion>) =>
  repo.guardarConCandado(id, candado, cambios);

const hayEnvioEnVuelo = (repo: RepositorioSuscripciones, id: string) => repo.hayEnvioEnVuelo(id);

/**
 * Hace la llamada de envío con la marca puesta. El repositorio pone la marca y DESPUÉS comprueba que el
 * candado sigue siendo de `candado`: quien lo perdió no llega a llamar al proveedor. Lanza ENVIO_EN_CURSO
 * si ya hay otra llamada en vuelo o si el candado se perdió.
 */
async function enVuelo<T>(repo: RepositorioSuscripciones, id: string, candado: string, llamada: () => Promise<T>): Promise<T> {
  const marca = await repo.marcarEnvioEnVuelo(id, candado);
  if (marca === null) throw new ErrorReclamo('ENVIO_EN_CURSO');
  try {
    return await llamada();
  } finally {
    // La llamada terminó, bien o mal: ya no puede completarse después.
    await repo.desmarcarEnvioEnVuelo(id, marca).catch(e => registrar('no se pudo quitar la marca de envío en vuelo', e));
  }
}

export function crearMensajeroSuscripciones(o: OpcionesMensajeroSuscripciones): MensajeroSuscripciones {
  const lista = new Set([o.buzonDemo, ...o.permitidos].map(c => c.trim().toLowerCase()));
  const permitido = (correo: string) => lista.has(correo.trim().toLowerCase());

  const soltar = (repo: RepositorioSuscripciones, id: string, candado: string) =>
    repo.soltarCandadoEnvio(id, candado).catch(e => registrar('no se pudo soltar el candado de envío', e));

  /** El mensaje del aviso, siempre igual para un mismo registro: misma clave, mismo contenido. */
  const enviarAviso = (s: Suscripcion, aviso: Aviso, correo: Efecto, candado: string, deps: ServiciosSuscripcion) =>
    enVuelo(deps.suscripciones, s.id, candado, () => deps.correo.enviar({
      para: aviso.para,
      asunto: aviso.asunto,
      texto: cuerpoAvisoSuscripcion(s, o.urlBase),
      ...htmlAvisoSuscripcion(cuerpoAvisoSuscripcion(s, o.urlBase), s, o.urlBase), // C6: sin secreto, `{}`
      programarPara: aviso.programado ? new Date(aviso.instante) : undefined,
      claveIdempotencia: correo.clave,
    }));

  const fueraDeVentana = (correo: Efecto, ahora: Date) =>
    correo.en !== null && ahora.getTime() - Date.parse(correo.en) > VENTANA_REINTENTO_MS;

  // --- asegurarAviso (sección 5) ---------------------------------------------------------------------------

  const asegurarAviso: AsegurarAviso = async (id, deps) => {
    const repo = deps.suscripciones;
    // 1. El mismo candado que usa `decidir`. Si está ocupado, otro lo está haciendo.
    let candado: string | null;
    try {
      candado = await repo.tomarCandadoEnvio(id);
    } catch (e) {
      if (esCodigo(e, 'SUSCRIPCION_NO_EXISTE')) return;
      throw e;
    }
    if (candado === null) return;
    const token = candado;
    try {
      // 2. No depende del estado: actúa mientras el correo esté pendiente y no haya decisión.
      const s = await repo.leer(id);
      if (!s || s.decision || !s.aviso?.correo) return;
      const aviso = s.aviso;
      let correo: Efecto = s.aviso.correo;
      const ahora = deps.ahora();
      const vivo = aviso.programado && Date.parse(aviso.instante) > ahora.getTime(); // puede seguir programado
      const guardarCorreo = (nuevo: Efecto) => escribir(repo, id, token, { aviso: { ...aviso, correo: nuevo } });

      if (correo.estado === 'hecho') {
        // Reparación: un aviso programado y todavía futuro debe estar en el índice del retroceso.
        if (vivo) await repo.registrarAvisoProgramado(id);
        return;
      }
      if (correo.estado !== 'pendiente') return;
      if (await hayEnvioEnVuelo(repo, id)) return; // una llamada anterior todavía puede completarse

      const primerIntento = correo.en === null;
      if (primerIntento) {
        // La entrada del índice se escribe ANTES de que el correo pueda existir: si esto falla, no se envía
        // nada y el siguiente intento empieza de nuevo. Un aviso programado nunca queda fuera del índice.
        if (aviso.programado) await repo.registrarAvisoProgramado(id);
        // 3. Instante del primer intento, guardado antes de llamar al proveedor.
        correo = { ...correo, en: ahora.toISOString() };
        await guardarCorreo(correo);
      } else if (fueraDeVentana(correo, ahora)) {
        // 4. Fuera de la ventana no se reenvía. Si el aviso ya no puede estar programado se cierra en `fallo`;
        // si todavía es futuro sigue `pendiente`: la antigüedad no prueba que el correo no exista.
        if (!vivo) await guardarCorreo({ ...correo, estado: 'fallo' });
        return;
      }
      // 5. Mismo contenido, misma clave y el instante único.
      let idProveedor: string;
      try {
        ({ id: idProveedor } = await enviarAviso(s, aviso, correo, token, deps));
      } catch (e) {
        if (esCodigo(e, 'ENVIO_EN_CURSO')) return;
        // 6. `fallo` solo si este fue el primer intento y fue rechazado: entonces nada pudo ser aceptado.
        // Un reintento rechazado no dice nada del intento anterior: sigue `pendiente`.
        registrar('no se pudo programar el aviso', e);
        if (primerIntento && envioRechazado(e)) await guardarCorreo({ ...correo, estado: 'fallo' });
        return;
      }
      // `hecho` = aceptado por el proveedor, no entregado: con instante futuro sigue siendo cancelable.
      await guardarCorreo({ ...correo, estado: 'hecho', idProveedor });
    } catch (e) {
      // Perdimos el candado a mitad de camino: el registro queda como lo dejó quien lo tiene ahora.
      if (!esCodigo(e, 'ENVIO_EN_CURSO')) throw e;
      registrar(`asegurarAviso perdió el candado de envío (${id})`, e);
    } finally {
      await soltar(repo, id, token);
    }
  };

  // --- retirar un aviso (lo usan `decidir` y `retirarAvisos`) ---------------------------------------------

  /**
   * Deja el aviso sin poder salir y devuelve el efecto como debe guardarse. Lanza CORREO_FALLO, sin cerrar
   * nada, mientras un reintento pueda cambiar el resultado: falla transitoria al cancelar, o intento de
   * resultado incierto que no se puede reconciliar. Si el proveedor rechaza la cancelación de forma
   * definitiva devuelve `sinCancelar`: el efecto queda como estaba (sigue programado) y quien llama decide.
   */
  async function retirarAviso(s: Suscripcion, aviso: Aviso, token: string, deps: ServiciosSuscripcion): Promise<AvisoRetirado> {
    const repo = deps.suscripciones;
    const correo = aviso.correo;
    const retirado = (efecto: Efecto | null): AvisoRetirado => ({ correo: efecto, sinCancelar: false });
    if (correo === null) return retirado(null);
    // `fallo` se guarda solo cuando nada pudo ser aceptado o ya no hay nada que cancelar (ver `asegurarAviso`).
    if (correo.estado === 'cancelado' || correo.estado === 'fallo') return retirado(correo);
    // Nunca se intentó: `asegurarAviso` ya no lo enviará porque habrá decisión.
    if (correo.estado === 'pendiente' && correo.en === null) return retirado({ ...correo, estado: 'cancelado' });
    const ahora = deps.ahora();
    const vivo = aviso.programado && Date.parse(aviso.instante) > ahora.getTime();
    // Ya salió, o era inmediato: no queda nada que cancelar.
    if (!vivo) return retirado(correo.estado === 'hecho' ? correo : { ...correo, estado: 'cancelado' });

    let actual = correo;
    if (actual.estado === 'pendiente') {
      // Intentado y sin resultado conocido: puede estar programado en Resend sin que guardáramos su id.
      // Dentro de la ventana, repetir el MISMO envío devuelve ese id sin crear otro correo. Fuera de ella
      // no hay forma de saberlo: no se cierra nada hasta que el instante pase.
      if (fueraDeVentana(actual, ahora)) throw new ErrorReclamo('CORREO_FALLO');
      let idProveedor: string;
      try {
        ({ id: idProveedor } = await enviarAviso(s, aviso, actual, token, deps));
      } catch (e) {
        if (esCodigo(e, 'ENVIO_EN_CURSO')) throw e;
        // Ni siquiera un rechazo de este reintento prueba que el intento anterior no fue aceptado.
        throw new ErrorReclamo('CORREO_FALLO', { causa: e });
      }
      actual = { ...actual, estado: 'hecho', idProveedor };
      await escribir(repo, s.id, token, { aviso: { ...aviso, correo: actual } }); // reconciliado
    }
    if (actual.idProveedor === null) throw new ErrorReclamo('CORREO_FALLO'); // `hecho` sin id: no se puede cancelar
    try {
      await deps.correo.cancelar(actual.idProveedor);
    } catch (e) {
      if (avisoNoExiste(e)) {
        registrar('el aviso ya no existe en Resend', e);
        return retirado(actual); // no hay nada programado: se deja como está
      }
      // Falla transitoria: no se confirma nada y la misma solicitud se puede repetir.
      if (!cancelacionRechazada(e)) throw new ErrorReclamo('CORREO_FALLO', { causa: e });
      // Rechazo definitivo: repetir no lo arregla. El registro dice la verdad: no quedó cancelado.
      registrar(`Resend no permitió cancelar el aviso (${s.id})`, e);
      return { correo: actual, sinCancelar: true };
    }
    return retirado({ ...actual, estado: 'cancelado' });
  }

  // --- decidir (sección 6) ---------------------------------------------------------------------------------

  /** Pasos 5 a 7 de «Cancelar»: valida, envía la solicitud con su clave y cierra el registro. */
  async function enviarSolicitud(s: Suscripcion, token: string, deps: ServiciosSuscripcion): Promise<Suscripcion> {
    const repo = deps.suscripciones;
    const decision = s.decision;
    if (!decision?.correo || !s.solicitud || !s.datos || !s.persona) throw new ErrorReclamo('ESTADO_INVALIDO');
    const persona = s.persona;
    const solicitud = s.solicitud;
    let correo: Efecto = decision.correo;
    const guardarCorreo = (nuevo: Efecto, estado?: 'solicitud_enviada') =>
      escribir(repo, s.id, token, { ...(estado ? { estado } : {}), decision: { ...decision, correo: nuevo } satisfies Decision });

    if (correo.estado !== 'hecho') {
      // 5. Defensa final antes de enviar.
      const problemas = o.validar?.(solicitud, s.datos, hoyEn('MX', deps.ahora())) ?? [];
      if (problemas.length > 0) throw new ErrorReclamo('SOLICITUD_NO_VALIDA', { problemas });

      const ahora = deps.ahora();
      // Hubo un intento que pudo ser aceptado. Esa incertidumbre y su instante se conservan pase lo que pase.
      const previoIncierto = correo.estado === 'pendiente' && correo.en !== null;
      if (previoIncierto && fueraDeVentana(correo, ahora)) {
        // Más de 23 h y no se sabe si salió: no se reenvía y se da por hecho (limitación prescrita).
        registrar(`solicitud incierta fuera de la ventana de idempotencia; no se reenvía (${s.id})`, '');
      } else {
        // 6. Intento nuevo (el primero, o tras un `fallo`, que garantiza que nada fue aceptado): se registra
        // antes del efecto y su ventana cuenta desde ahora.
        if (!previoIncierto) {
          correo = { ...correo, estado: 'pendiente', en: ahora.toISOString() };
          await guardarCorreo(correo);
        }
        const intento = correo;
        try {
          const { id: idProveedor } = await enVuelo(repo, s.id, token, () => deps.correo.enviar({
            para: decision.para ?? o.buzonDemo,
            cc: permitido(persona.correo) ? persona.correo : undefined,
            responderA: persona.correo,
            asunto: decision.asunto ?? solicitud.asunto,
            texto: cuerpoSolicitudCancelacion(s),
            claveIdempotencia: intento.clave,
          }));
          correo = { ...correo, idProveedor };
        } catch (e) {
          if (esCodigo(e, 'ENVIO_EN_CURSO')) throw e;
          // `fallo` solo si este intento abrió la ventana y fue rechazado: nada pudo ser aceptado.
          // Si ya había un intento incierto, el rechazo de este no lo aclara: sigue `pendiente`.
          if (!previoIncierto && envioRechazado(e)) await guardarCorreo({ ...correo, estado: 'fallo' }).catch(() => undefined);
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
    const token = candado;

    try {
      // Una llamada de envío anterior (de alguien que perdió el candado) todavía puede completarse:
      // no se confirma nada hasta que termine.
      if (await hayEnvioEnVuelo(repo, id)) throw new ErrorReclamo('ENVIO_EN_CURSO');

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
        // 3. Retira el aviso si todavía puede salir. Si no se puede confirmar, no se cierra nada.
        // Un rechazo definitivo de la cancelación no detiene la decisión: el aviso queda marcado `sinCancelar`.
        const retiro = await retirarAviso(s, s.aviso, token, deps);
        const aviso: Aviso = { ...s.aviso, correo: retiro.correo, ...(retiro.sinCancelar ? { sinCancelar: true } : {}) };
        // 4. Congela la opción antes de cualquier efecto, en la misma escritura que deja el aviso retirado.
        const en = deps.ahora().toISOString();
        if (opcion === 'mantener') {
          s = await escribir(repo, id, token, { aviso, estado: 'mantenida', decision: { opcion, en, para: null, asunto: null, correo: null } });
          return { suscripcion: s, pasos: pasosDe(s) };
        }
        s = await escribir(repo, id, token, {
          aviso,
          decision: {
            opcion, en, para: o.buzonDemo, asunto: s.solicitud.asunto,
            correo: { estado: 'pendiente', clave: `cancelacion:${id}`, idProveedor: null, en: null },
          },
        });
      }

      s = await enviarSolicitud(s, token, deps);
      return { suscripcion: s, pasos: pasosDe(s) };
    } finally {
      await soltar(repo, id, token);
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
        if (candado === null || await hayEnvioEnVuelo(repo, id)) {
          fallidos.push(id);
          continue;
        }
        const s = await repo.leer(id);
        const correo = s?.aviso?.correo;
        if (!s?.aviso || !correo) continue;
        // Solo lo que puede seguir programado: aceptado (`hecho`) o intentado sin resultado conocido.
        const candidato = correo.estado === 'hecho' || (correo.estado === 'pendiente' && correo.en !== null);
        if (!candidato || !s.aviso.programado || Date.parse(s.aviso.instante) <= deps.ahora().getTime()) continue;
        // Lanza si no se puede confirmar que dejó de estar programado: el id queda en `fallidos`.
        const { correo: retirado, sinCancelar } = await retirarAviso(s, s.aviso, candado, deps);
        if (sinCancelar) {
          fallidos.push(id); // el proveedor no permitió cancelarlo: sigue programado
          continue;
        }
        // Ya no puede salir (cancelado ahora, o ya no existe en el proveedor): la marca `sinCancelar` que
        // dejó una decisión anterior deja de ser cierta y se quita en la misma escritura.
        const { sinCancelar: marca, ...aviso } = s.aviso;
        const ahoraCancelado = retirado?.estado === 'cancelado';
        if (ahoraCancelado || marca) await escribir(repo, id, candado, { aviso: { ...aviso, correo: retirado } });
        if (ahoraCancelado) cancelados += 1;
      } catch (e) {
        if (esCodigo(e, 'SUSCRIPCION_NO_EXISTE')) continue; // el registro ya venció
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
