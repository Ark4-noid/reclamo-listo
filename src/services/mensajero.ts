import { registrarCorreoCaso } from '@/services/registrarCorreo';
// Mensajero: aprobación y envío (docs/spec/02-arquitectura.md, sección 7).
// Objetivo: UN solo correo por caso, aunque lleguen dos peticiones a la vez o la función muera a mitad.
// Cada efecto externo se registra como 'pendiente' ANTES de ejecutarse, con todo lo que se va a enviar
// ya fijado; un reintento reutiliza ese registro tal cual (misma clave, mismo destinatario, misma fecha).
import { createHash } from 'node:crypto';
import {
  ESTADOS_ENVIADOS, ErrorReclamo, nombreFotoDe,
  type AprobarYEnviar, type Caso, type Carta, type Efecto, type Envio, type Fecha, type MensajeCorreo,
  type PasoEnvio, type ProblemaCarta, type Seguimiento,
} from '@/contracts';
import { fechaLarga, hoyEn } from '@/lib/fechas';
import { conBotonesSeguimiento } from '@/services/acciones/botones';
import { escalamientoTrasEnvio } from './respuestaEmpresa';
import { obtenerModuloTipo } from './tipos';
import { cuerpoCarta as cuerpoCartaComun } from './cuerpoCarta';
import { ErrorResend, destinosPermitidos } from './correo';

export type OpcionesMensajero = {
  /** DEMO_INBOX: destino efectivo de la carta en modo demostración. */
  buzonDemo: string;
  /** ALLOWED_RECIPIENTS: si el correo de la persona está aquí, recibe copia y aviso. */
  permitidos: string[];
  /** FOLLOWUP_SECONDS: si existe, reemplaza los 5 días hábiles del seguimiento. */
  segundosSeguimiento?: number;
  /** NEXT_PUBLIC_BASE_URL, sin barra final. */
  urlBase: string;
  /**
   * Defensa final antes de enviar: los validadores de código de la carta (paquete 1).
   * Si devuelve problemas, no se envía: 422 CARTA_NO_VALIDA.
   */
  validar?: (caso: Caso, hoy: Fecha) => ProblemaCarta[];
};

/**
 * Resend conserva las claves de idempotencia 24 horas. Pasada esta ventana (con una hora de margen),
 * repetir un envío con la misma clave ya no está protegido: saldría una segunda carta.
 */
export const VENTANA_IDEMPOTENCIA_MS = 23 * 3_600_000;

/**
 * El proveedor respondió con un rechazo definitivo: la carta NO salió y el reintento debe enviarla.
 * Todo lo demás (sin respuesta, red, tiempo agotado, 5xx, 408, o 409 por otra petición con la misma
 * clave) es un resultado incierto: no se sabe si llegó.
 */
function rechazoDefinitivo(e: unknown): boolean {
  if (e instanceof ErrorReclamo) return e.codigo === 'DESTINO_NO_PERMITIDO'; // ni siquiera se llamó al proveedor
  return e instanceof ErrorResend && e.estado !== null && e.estado >= 400 && e.estado < 500 && e.estado !== 408 && e.estado !== 409;
}
const EXTENSION: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const huella = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

// Textos públicos conservados; su contenido se despacha por módulo.
export function cuerpoCarta(caso: Caso, carta: Carta, canal: string | null) {
  return cuerpoCartaComun(caso, carta, canal, obtenerModuloTipo(caso.tipo).documento(caso, carta).parrafos);
}
export function cuerpoAviso(caso: Caso, enviadoEn: string, urlBase: string) {
  if (!caso.persona || !caso.pais) throw new ErrorReclamo('DATOS_INVALIDOS');
  const plan = obtenerModuloTipo(caso.tipo).avisos(caso, { ahora: new Date(enviadoEn), enviadoEn, urlBase });
  if (!plan.correo) throw new ErrorReclamo('ESTADO_INVALIDO');
  return plan.correo;
}

// --- Resultado para la pantalla --------------------------------------------------------------

export function pasosDe(caso: Caso): PasoEnvio[] {
  const { envio, seguimiento } = caso;
  const enviado = envio?.correo.estado === 'hecho';
  return [
    { paso: 'pdf', ok: envio !== null, texto: envio ? 'PDF generado' : 'PDF sin generar' },
    { paso: 'correo', ok: enviado, texto: envio && enviado ? 'Correo enviado al buzón de prueba' : 'Correo sin enviar' },
    {
      paso: 'seguimiento',
      ok: seguimiento !== null,
      texto: seguimiento
        ? `Recordatorio para el ${fechaLarga(hoyEn(caso.pais ?? 'MX', new Date(seguimiento.programadoPara)))}`
        : 'Recordatorio sin programar',
    },
  ];
}

// --- Aprobación y envío ----------------------------------------------------------------------

export function crearMensajero(o: OpcionesMensajero): { aprobarYEnviar: AprobarYEnviar } {
  const permitido = destinosPermitidos(o.buzonDemo, o.permitidos);

  const aprobarYEnviar: AprobarYEnviar = async (casoId, cartaVersion, deps, personaNueva) => {
    // Paso 1 (y 3): estado enviado o posterior → resultado existente; si no está listo o la versión no es la vigente → 409.
    const comprobar = async (): Promise<{ caso: Caso; yaEnviado: boolean }> => {
      const caso = await deps.casos.leer(casoId);
      if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');
      if (ESTADOS_ENVIADOS.includes(caso.estado)) return { caso, yaEnviado: true };
      if (caso.estado !== 'listo_para_aprobar' || caso.carta?.version !== cartaVersion) throw new ErrorReclamo('ESTADO_INVALIDO');
      return { caso, yaEnviado: false };
    };

    const primera = await comprobar();
    if (primera.yaEnviado) return { caso: primera.caso, pasos: pasosDe(primera.caso) };

    // Paso 2: candado de envío.
    const candado = await deps.casos.tomarCandadoEnvio(casoId);
    if (candado === null) throw new ErrorReclamo('ENVIO_EN_CURSO');
    try {
      // Paso 3: el caso pudo cambiar mientras se tomaba el candado.
      const segunda = await comprobar();
      if (segunda.yaEnviado) return { caso: segunda.caso, pasos: pasosDe(segunda.caso) };
      let caso = segunda.caso;
      const congelado = caso.envio?.cartaVersion === cartaVersion ? caso.envio : null;
      const persona = congelado?.persona ?? caso.persona ?? personaNueva;
      const pais = congelado?.pais ?? caso.pais;
      if (!persona) throw new ErrorReclamo('FALTA_PERSONA');
      if (!pais) throw new ErrorReclamo('DATOS_INVALIDOS');
      caso = { ...caso, persona, pais, carta: congelado?.carta ?? caso.carta };
      const carta = caso.carta;
      if (!carta) throw new ErrorReclamo('ESTADO_INVALIDO');
      if (congelado) {
        caso = await deps.casos.guardar(casoId, { persona, pais, carta });
        await registrarCorreoCaso(caso, deps);
      }

      // Un registro de otra versión de la carta no sirve: se empieza de cero.
      const previo = congelado;
      let envio: Envio;

      if (previo?.correo.estado === 'hecho') {
        // Falla después del paso 8: el correo ya salió. Se salta el envío y se continúa desde el paso 9.
        envio = previo;
      } else if (
        previo?.correo.estado === 'pendiente' && previo.correo.en
        && deps.ahora().getTime() - Date.parse(previo.correo.en) > VENTANA_IDEMPOTENCIA_MS
      ) {
        // Solo para el resultado incierto (`pendiente`): un `fallo` es un rechazo definitivo y se reenvía.
        // Hubo un intento hace más de 23 horas y no se sabe si la carta salió. Fuera de la ventana de
        // idempotencia de Resend, reintentar podría enviar una segunda carta: NO se reenvía.
        // El efecto se da por hecho con el instante de aquel intento (sin id de proveedor) y se continúa.
        console.error(`[mensajero] envío incierto fuera de la ventana de idempotencia; no se reenvía (caso ${casoId})`);
        envio = { ...previo, correo: { ...previo.correo, estado: 'hecho' }, enviadoEn: previo.correo.en };
        caso = await deps.casos.guardar(casoId, { envio });
      } else {
        // Paso 4: defensa final.
        const problemas = (o.validar ?? obtenerModuloTipo(caso.tipo).validarCarta)(caso, hoyEn(pais, deps.ahora()));
        if (problemas.length > 0) throw new ErrorReclamo('CARTA_NO_VALIDA', { problemas });

        // Paso 5: PDF y huella.
        const pdf = previo?.pdfBase64 ? new Uint8Array(Buffer.from(previo.pdfBase64, 'base64')) : await deps.pdf.generar(caso);
        // En un reintento, el PDF regenerado debe ser el mismo que se registró: si no, no se envía
        // (ni se actualiza la huella en silencio). Con otra huella, además, Resend rechazaría la clave.
        if (previo && huella(pdf) !== previo.pdfSha256) {
          throw new ErrorReclamo('CORREO_FALLO', {
            causa: new Error(`La huella del PDF regenerado no coincide con la registrada para el envío (caso ${casoId}); no se envía`),
          });
        }

        // Paso 6: registro durable ANTES del efecto. Si había uno pendiente o fallido, se reutiliza tal cual.
        envio = previo ?? {
          modo: 'demo',
          cartaVersion,
          para: o.buzonDemo,
          asunto: carta.asunto,
          canalMostrado: caso.canal?.correo ?? caso.canal?.urlFormulario ?? null,
          copiaALaPersona: permitido(persona.correo),
          pdfSha256: huella(pdf),
          // `en` guarda el instante del primer intento mientras el efecto no esté hecho.
          correo: { estado: 'pendiente', clave: `correo:${casoId}:v${cartaVersion}`, idProveedor: null, en: deps.ahora().toISOString() },
          enviadoEn: null,
          persona, pais, carta, pdfBase64: Buffer.from(pdf).toString('base64'),
        };
        envio = { ...envio, persona, pais, carta, pdfBase64: Buffer.from(pdf).toString('base64') };
        if (previo?.correo.estado === 'fallo') {
          // El intento anterior fue rechazado: no salió nada. Este es un intento nuevo, y su ventana
          // de idempotencia cuenta desde ahora (se registra ANTES del efecto, como el primero).
          envio = { ...envio, correo: { ...previo.correo, estado: 'pendiente', en: deps.ahora().toISOString() } };
        }
        if (!previo || !previo.pdfBase64 || previo.correo.estado === 'fallo') {
          caso = await deps.casos.guardar(casoId, { envio, persona, pais, carta });
          if (!congelado) await registrarCorreoCaso(caso, deps);
        }

        // Paso 7: el envío, con la clave de idempotencia del registro.
        const boleta = obtenerModuloTipo(caso.tipo).adjuntaImagen === false ? null : await deps.casos.leerBoleta(casoId);
        const cuerpo = cuerpoCarta(caso, carta, envio.canalMostrado);
        const mensaje: MensajeCorreo = {
          para: envio.para,
          ...(envio.copiaALaPersona ? { cc: persona.correo } : {}),
          responderA: persona.correo,
          asunto: envio.asunto,
          texto: cuerpo.texto,
          html: cuerpo.html,
          adjuntos: [
            { nombre: 'reclamo.pdf', mime: 'application/pdf', bytes: pdf },
            ...(boleta ? [{ nombre: `${nombreFotoDe(caso.tipo)}.${EXTENSION[boleta.mime] ?? 'jpg'}`, mime: boleta.mime, bytes: boleta.bytes }] : []),
          ],
          claveIdempotencia: envio.correo.clave,
        };
        let idProveedor: string;
        try {
          ({ id: idProveedor } = await deps.correo.enviar(mensaje));
        } catch (e) {
          // El estado del caso no cambia y se puede reintentar con la misma clave. El efecto queda `fallo`
          // solo si el proveedor lo rechazó; si el resultado es incierto sigue `pendiente`, con el instante del intento.
          if (rechazoDefinitivo(e)) {
            await deps.casos.guardar(casoId, { envio: { ...envio, correo: { ...envio.correo, estado: 'fallo' } } }).catch(() => undefined);
          }
          if (e instanceof ErrorReclamo && e.codigo === 'DESTINO_NO_PERMITIDO') throw e;
          throw new ErrorReclamo('CORREO_FALLO', { causa: e });
        }

        // Paso 8.
        const en = deps.ahora().toISOString();
        envio = { ...envio, correo: { ...envio.correo, estado: 'hecho', idProveedor, en }, enviadoEn: en };
        caso = await deps.casos.guardar(casoId, { envio });
      }
      const enviadoEn = envio.enviadoEn ?? envio.correo.en ?? deps.ahora().toISOString();

      const planAvisos = obtenerModuloTipo(caso.tipo).avisos(caso, {
        ahora: deps.ahora(), enviadoEn, urlBase: o.urlBase, segundosSeguimiento: o.segundosSeguimiento,
      });

      // Paso 9: fecha del seguimiento. Si un intento anterior ya la guardó, no se recalcula.
      let seguimiento: Seguimiento;
      if (caso.seguimiento) {
        seguimiento = caso.seguimiento;
      } else {
        const programado = planAvisos.programadoPara;
        seguimiento = {
          programadoPara: programado.toISOString(),
          // null = no se programa aviso: el correo de la persona no está permitido en modo demostración.
          aviso: permitido(persona.correo) && planAvisos.correo !== null
            ? { estado: 'pendiente', clave: `aviso:${casoId}`, idProveedor: null, en: null }
            : null,
          respuesta: 'pendiente',
          respondidoEn: null,
        };
        caso = await deps.casos.guardar(casoId, { seguimiento }); // registro durable ANTES del efecto
      }

      // Paso 10: aviso programado. Uno hecho se salta; uno pendiente se intenta con los mismos datos;
      // uno fallido no se reintenta. Si falla no es fatal: el seguimiento funciona igual por la página.
      if (seguimiento.aviso?.estado === 'pendiente' && planAvisos.correo) {
        const cuerpo = conBotonesSeguimiento(planAvisos.correo, caso, o.urlBase); // C6 (R9: sin secreto, igual que antes)
        let aviso: Efecto = seguimiento.aviso;
        try {
          const { id } = await deps.correo.enviar({
            para: persona.correo,
            asunto: cuerpo.asunto,
            texto: cuerpo.texto,
            html: cuerpo.html,
            programarPara: new Date(seguimiento.programadoPara),
            claveIdempotencia: aviso.clave,
          });
          aviso = { ...aviso, estado: 'hecho', idProveedor: id, en: deps.ahora().toISOString() };
        } catch (e) {
          console.error('[mensajero] no se pudo programar el aviso', e instanceof Error ? e.message : e);
          aviso = { ...aviso, estado: 'fallo' };
        }
        seguimiento = { ...seguimiento, aviso };
      }

      // Paso 11. La queja para la autoridad se armó al procesar, antes de la firma: ahora que la carta salió se
      // completa con el nombre con que firmó la persona y la fecha del envío (N1b). Es una plantilla, no un efecto.
      const escalamiento = escalamientoTrasEnvio(caso);
      caso = await deps.casos.guardar(casoId, { seguimiento, estado: 'enviado', ...(escalamiento ? { escalamiento } : {}) });
      return { caso, pasos: pasosDe(caso) };
    } finally {
      // Con el token de esta adquisición: si el candado venció y lo tomó otra petición, no se lo quita.
      await deps.casos.soltarCandadoEnvio(casoId, candado).catch(() => undefined);
    }
  };

  return { aprobarYEnviar };
}
