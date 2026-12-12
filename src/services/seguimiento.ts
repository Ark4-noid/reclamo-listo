// Respuesta de la persona al seguimiento (docs/spec/02-arquitectura.md, sección 8):
// «Sí, se resolvió» → resuelto · «No me han respondido» y «Me respondieron, pero no me sirve» → escalado.
// Al escalar, la queja se vuelve a armar con lo que pasó: nunca dice «no he recibido respuesta» si hubo respuesta.
// Si el aviso programado sigue pendiente de salir, se cancela en Resend.
//
// Solo la PRIMERA respuesta se aplica: leer, cancelar y guardar ocurren con el candado de envío
// tomado (el mismo SET NX del Mensajero; no compiten, porque aprobar solo actúa en `listo_para_aprobar`).
// Una respuesta duplicada espera a que la primera termine y devuelve el caso vigente, sin escribir nada.
import { ErrorReclamo, type Caso, type Efecto, type ResponderSeguimiento } from '@/contracts';
import { cancelacionRechazada as rechazoDefinitivo } from './correo';
import { escalamientoTrasEnvio } from './respuestaEmpresa';

/** Espera de una respuesta duplicada mientras otra tiene el candado. */
const ESPERA_MS = 100;
const MAX_ESPERAS = 30;

export const responderSeguimiento: ResponderSeguimiento = async (casoId, respuesta, deps) => {
  const destino = respuesta === 'resuelto' ? 'resuelto' : 'escalado';

  /** Lee el caso vigente: `aplicada` si ya tiene esta respuesta; lanza si no admite ninguna. */
  const vigente = async (): Promise<{ caso: Caso; aplicada: boolean }> => {
    const caso = await deps.casos.leer(casoId);
    if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');
    if (caso.estado === destino) return { caso, aplicada: true }; // repetir la misma respuesta devuelve el caso tal cual
    if ((caso.estado !== 'enviado' && caso.estado !== 'toca_seguimiento') || !caso.seguimiento) {
      throw new ErrorReclamo('ESTADO_INVALIDO');
    }
    return { caso, aplicada: false };
  };

  const primera = await vigente();
  if (primera.aplicada) return primera.caso;

  // Candado: si otra petición está respondiendo, se espera su resultado en vez de escribir encima.
  let candado = await deps.casos.tomarCandadoEnvio(casoId);
  for (let i = 0; candado === null && i < MAX_ESPERAS; i += 1) {
    await new Promise(r => setTimeout(r, ESPERA_MS));
    const actual = await vigente();
    if (actual.aplicada) return actual.caso;
    candado = await deps.casos.tomarCandadoEnvio(casoId);
  }
  if (candado === null) throw new ErrorReclamo('ENVIO_EN_CURSO');

  try {
    // Con el candado tomado se vuelve a leer: el caso pudo cambiar.
    const { caso, aplicada } = await vigente();
    if (aplicada) return caso;
    const seguimiento = caso.seguimiento!;

    // El aviso se cancela si todavía no salió: programado con éxito y con fecha futura,
    // o a medio programar. Uno que ya salió, falló o se canceló queda como está.
    const ahora = deps.ahora();
    let aviso: Efecto | null = seguimiento.aviso;
    const porSalir = aviso !== null && (
      aviso.estado === 'pendiente'
      || (aviso.estado === 'hecho' && Date.parse(seguimiento.programadoPara) > ahora.getTime())
    );
    if (aviso && porSalir) {
      let cancelado = true;
      if (aviso.idProveedor) {
        try {
          await deps.correo.cancelar(aviso.idProveedor);
        } catch (e) {
          // Falla transitoria: NO se confirma la respuesta. El caso queda como estaba y la misma
          // solicitud se puede repetir (volverá a intentar la cancelación).
          if (!rechazoDefinitivo(e)) throw new ErrorReclamo('CORREO_FALLO', { causa: e });
          // Rechazo definitivo: no hay nada que cancelar. El registro dice la verdad: no quedó cancelado.
          console.error('[seguimiento] Resend no permitió cancelar el aviso', e instanceof Error ? e.message : e);
          cancelado = false;
        }
      }
      if (cancelado) aviso = { ...aviso, estado: 'cancelado' };
    }

    return await deps.casos.guardar(casoId, {
      estado: destino,
      seguimiento: { ...seguimiento, aviso, respuesta, respondidoEn: ahora.toISOString() },
      // N1: la queja queda escrita con el motivo real, el nombre firmado y la fecha del envío.
      ...(respuesta === 'resuelto' ? {} : { escalamiento: escalamientoTrasEnvio(caso, respuesta) }),
    });
  } finally {
    await deps.casos.soltarCandadoEnvio(casoId, candado).catch(() => undefined);
  }
};
