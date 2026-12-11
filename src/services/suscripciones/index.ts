// ARRANQUE (paquete N0). El paquete N3 reemplaza el cuerpo de este archivo con los servicios definitivos
// (docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 5, 6 y 8).
//
// El contenedor (src/lib/container.ts) importa de aquí exactamente estos dos nombres, con estas firmas.
// N3 debe conservarlos para no tener que tocar el contenedor:
//   - crearRepositorioSuscripciones(almacen, opciones) → RepositorioSuscripciones   (pendiente: lanza)
//   - crearMensajeroSuscripciones(opciones) → { asegurarAviso, decidir, retirarAvisos }
//
// El mensajero de este arranque sigue los pasos de la spec sobre las interfaces de `ServiciosSuscripcion`,
// así que funciona con el repositorio en memoria y el correo falso (USE_FAKES=1) y deja recorrer todo el flujo.
// Es la versión simple: NO distingue entre fallas transitorias y definitivas del proveedor ni está probado
// contra las carreras de la sección 6. Eso es trabajo de N3.
import {
  ESTADOS_SUSCRIPCION_FINALES, ErrorReclamo, textoSolicitud,
  type AsegurarAviso, type DecidirSuscripcion, type Efecto, type PasoDecision, type RepositorioSuscripciones,
  type RetirarAvisos, type ServiciosSuscripcion, type Suscripcion, type ValidarSolicitud,
} from '@/contracts';
import { fechaLarga, hoyEn } from '@/lib/fechas';
import type { AlmacenRedis } from '../redis/almacen';

/** Pasada esta ventana la clave de idempotencia ya no protege de un duplicado: no se reenvía. */
export const VENTANA_REINTENTO_MS = 23 * 3_600_000;
/** Cuánto espera `decidir` el candado de envío antes de responder ENVIO_EN_CURSO. */
export const ESPERA_CANDADO_MS = 3_000;

export type OpcionesRepositorioSuscripciones = { ahora?: () => Date };

/** Repositorio de suscripciones sobre Redis, con claves `sus:` y vencimiento absoluto de 45 días. Pendiente del paquete N3. */
export function crearRepositorioSuscripciones(almacen: AlmacenRedis, opciones: OpcionesRepositorioSuscripciones = {}): RepositorioSuscripciones {
  void almacen; void opciones;
  throw new Error('El repositorio de suscripciones en Redis todavía no existe (paquete N3). Usa USE_FAKES=1.');
}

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

export function crearMensajeroSuscripciones(o: OpcionesMensajeroSuscripciones): MensajeroSuscripciones {
  const lista = new Set([o.buzonDemo, ...o.permitidos].map(c => c.trim().toLowerCase()));
  const permitido = (correo: string) => lista.has(correo.trim().toLowerCase());

  const asegurarAviso: AsegurarAviso = async (id, deps) => {
    const repo = deps.suscripciones;
    // 1. El mismo candado que usa `decidir`. Si está ocupado, otro lo está haciendo.
    const candado = await repo.tomarCandadoEnvio(id).catch(() => null);
    if (candado === null) return;
    try {
      // 2. No depende del estado: actúa mientras el correo esté pendiente y no haya decisión.
      const s = await repo.leer(id);
      if (!s || s.decision || !s.aviso?.correo || s.aviso.correo.estado !== 'pendiente') return;
      const aviso = s.aviso;
      let correo: Efecto = s.aviso.correo;
      const ahora = deps.ahora();

      // 3. Instante del primer intento.
      if (correo.en === null) {
        correo = { ...correo, en: ahora.toISOString() };
        await repo.guardar(id, { aviso: { ...aviso, correo } });
      }
      // 4. Fuera de la ventana no se sabe si salió: no se reenvía.
      if (ahora.getTime() - Date.parse(correo.en!) > VENTANA_REINTENTO_MS) {
        await repo.guardar(id, { aviso: { ...aviso, correo: { ...correo, estado: 'fallo' } } });
        return;
      }
      // 5. Mismo contenido, misma clave y el instante único.
      try {
        const { id: idProveedor } = await deps.correo.enviar({
          para: aviso.para,
          asunto: aviso.asunto,
          texto: cuerpoAvisoSuscripcion(s, o.urlBase),
          programarPara: aviso.programado ? new Date(aviso.instante) : undefined,
          claveIdempotencia: correo.clave,
        });
        // 6. `hecho` = aceptado por el proveedor.
        await repo.guardar(id, { aviso: { ...aviso, correo: { ...correo, estado: 'hecho', idProveedor } } });
        if (aviso.programado) await repo.registrarAvisoProgramado(id);
      } catch (e) {
        // Destino no permitido: definitivo. Cualquier otra falla queda `pendiente` para el siguiente intento.
        if (e instanceof ErrorReclamo && e.codigo === 'DESTINO_NO_PERMITIDO') {
          await repo.guardar(id, { aviso: { ...aviso, correo: { ...correo, estado: 'fallo' } } });
        }
      }
    } finally {
      await repo.soltarCandadoEnvio(id, candado);
    }
  };

  const decidir: DecidirSuscripcion = async (id, opcion, deps) => {
    const repo = deps.suscripciones;
    if (!await repo.leer(id)) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');

    // Candado de envío: si está ocupado, espera hasta 3 s.
    const limite = Date.now() + ESPERA_CANDADO_MS;
    let candado = await repo.tomarCandadoEnvio(id);
    while (candado === null && Date.now() < limite) {
      await esperar(150);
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

      // 2. Si ya hay decisión: la contraria se rechaza siempre; la misma se devuelve o se termina.
      if (s.decision) {
        if (s.decision.opcion !== opcion) throw new ErrorReclamo('DECISION_YA_TOMADA');
        if (final) return { suscripcion: s, pasos: pasosDe(s) };
      } else {
        // 3. Retira el aviso si todavía puede salir: pendiente, o hecho con instante futuro.
        let avisoCorreo = s.aviso.correo;
        const puedeSalir = avisoCorreo !== null && (avisoCorreo.estado === 'pendiente'
          || (avisoCorreo.estado === 'hecho' && Date.parse(s.aviso.instante) > deps.ahora().getTime()));
        if (avisoCorreo && puedeSalir) {
          if (avisoCorreo.idProveedor) {
            try {
              await deps.correo.cancelar(avisoCorreo.idProveedor);
            } catch (e) {
              throw new ErrorReclamo('CORREO_FALLO', { causa: e }); // no se guarda nada: se repite
            }
          }
          avisoCorreo = { ...avisoCorreo, estado: 'cancelado' };
        }

        // 4. Congela la opción antes de cualquier efecto, en una sola escritura.
        const en = deps.ahora().toISOString();
        const aviso = { ...s.aviso, correo: avisoCorreo };
        if (opcion === 'mantener') {
          s = await repo.guardar(id, {
            aviso, estado: 'mantenida', decision: { opcion, en, para: null, asunto: null, correo: null },
          });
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

      const decision = s.decision!;
      if (decision.opcion === 'mantener') {
        // Un «Mantener» siempre queda cerrado en la misma escritura que lo congela.
        return { suscripcion: s, pasos: pasosDe(s) };
      }

      // 5. Defensa final antes de enviar.
      const problemas = o.validar?.(s.solicitud!, s.datos!, hoyEn('MX', deps.ahora())) ?? [];
      if (problemas.length > 0) throw new ErrorReclamo('SOLICITUD_NO_VALIDA', { problemas });

      // 6. Envío con la misma clave. Pasada la ventana no se reenvía y el efecto se da por hecho.
      let correo: Efecto = decision.correo!;
      const dentroDeVentana = correo.en === null || deps.ahora().getTime() - Date.parse(correo.en) <= VENTANA_REINTENTO_MS;
      if (correo.estado !== 'hecho' && dentroDeVentana) {
        if (correo.en === null) {
          correo = { ...correo, en: deps.ahora().toISOString() };
          await repo.guardar(id, { decision: { ...decision, correo } });
        }
        try {
          const { id: idProveedor } = await deps.correo.enviar({
            para: decision.para ?? o.buzonDemo,
            cc: permitido(s.persona.correo) ? s.persona.correo : undefined,
            responderA: s.persona.correo,
            asunto: decision.asunto ?? s.solicitud!.asunto,
            texto: cuerpoSolicitudCancelacion(s),
            claveIdempotencia: correo.clave,
          });
          correo = { ...correo, idProveedor };
        } catch (e) {
          await repo.guardar(id, { decision: { ...decision, correo: { ...correo, estado: 'fallo' } } });
          throw new ErrorReclamo('CORREO_FALLO', { causa: e });
        }
      }

      // 7. Correo hecho y estado final, juntos.
      s = await repo.guardar(id, { estado: 'solicitud_enviada', decision: { ...decision, correo: { ...correo, estado: 'hecho' } } });
      return { suscripcion: s, pasos: pasosDe(s) };
    } finally {
      await repo.soltarCandadoEnvio(id, candado);
    }
  };

  const retirarAvisos: RetirarAvisos = async (deps: ServiciosSuscripcion) => {
    const repo = deps.suscripciones;
    let cancelados = 0;
    const fallidos: string[] = [];
    for (const id of await repo.listarAvisosProgramados()) {
      try {
        const s = await repo.leer(id);
        const correo = s?.aviso?.correo;
        if (!s?.aviso || !correo || correo.estado !== 'hecho' || !correo.idProveedor) continue;
        if (Date.parse(s.aviso.instante) <= deps.ahora().getTime()) continue; // ya salió: no se toca
        await deps.correo.cancelar(correo.idProveedor);
        await repo.guardar(id, { aviso: { ...s.aviso, correo: { ...correo, estado: 'cancelado' } } });
        cancelados += 1;
      } catch {
        fallidos.push(id);
      }
    }
    return { cancelados, fallidos };
  };

  return { asegurarAviso, decidir, retirarAvisos };
}
