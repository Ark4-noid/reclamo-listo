// Respuesta de la persona al seguimiento (docs/spec/02-arquitectura.md, sección 8):
// «Sí, se resolvió» → resuelto · «No me han respondido» → escalado.
// Si el aviso programado sigue pendiente de salir, se cancela en Resend.
import { ErrorReclamo, TransicionInvalida, type Caso, type Efecto, type ResponderSeguimiento } from '@/contracts';

export const responderSeguimiento: ResponderSeguimiento = async (casoId, respuesta, deps) => {
  const caso = await deps.casos.leer(casoId);
  if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');
  const destino = respuesta === 'resuelto' ? 'resuelto' : 'escalado';
  if (caso.estado === destino) return caso; // repetir la misma respuesta devuelve el caso tal cual
  if ((caso.estado !== 'enviado' && caso.estado !== 'toca_seguimiento') || !caso.seguimiento) {
    throw new ErrorReclamo('ESTADO_INVALIDO');
  }

  // El aviso se cancela si todavía no salió: programado con éxito y con fecha futura,
  // o a medio programar. Uno que ya salió, falló o se canceló queda como está.
  const ahora = deps.ahora();
  let aviso: Efecto | null = caso.seguimiento.aviso;
  const porSalir = aviso !== null && (
    aviso.estado === 'pendiente'
    || (aviso.estado === 'hecho' && Date.parse(caso.seguimiento.programadoPara) > ahora.getTime())
  );
  if (aviso && porSalir) {
    let cancelado = true;
    if (aviso.idProveedor) {
      try {
        await deps.correo.cancelar(aviso.idProveedor);
      } catch (e) {
        // No es fatal: la respuesta de la persona se guarda igual. El registro dice la verdad.
        console.error('[seguimiento] no se pudo cancelar el aviso', e instanceof Error ? e.message : e);
        cancelado = false;
      }
    }
    if (cancelado) aviso = { ...aviso, estado: 'cancelado' };
  }

  const cambios: Partial<Caso> = {
    estado: destino,
    seguimiento: { ...caso.seguimiento, aviso, respuesta, respondidoEn: ahora.toISOString() },
  };
  try {
    return await deps.casos.guardar(casoId, cambios);
  } catch (e) {
    if (!(e instanceof TransicionInvalida)) throw e;
    // Otra petición respondió en medio. Si fue la misma respuesta, es el mismo resultado.
    const actual = await deps.casos.leer(casoId);
    if (actual?.estado === destino) return actual;
    throw new ErrorReclamo('ESTADO_INVALIDO');
  }
};
