import { registrarCorreoCaso } from '@/services/registrarCorreo';
// Mensajero y seguimiento falsos. Siguen los pasos de docs/spec/02-arquitectura.md, sección 7,
// sobre los servicios que reciben. Validan la carta con el módulo del tipo antes del envío.
import { createHash } from 'node:crypto';
import {
  ESTADOS_ENVIADOS, ErrorReclamo, nombreFotoDe,
  type AprobarYEnviar, type Caso, type Envio, type PasoEnvio, type ResponderSeguimiento, type Seguimiento,
} from '@/contracts';
import { fechaLarga, hoyEn } from '@/lib/fechas';
import { conBotonesSeguimiento } from '@/services/acciones/botones';
import { escalamientoTrasEnvio } from '@/services/respuestaEmpresa';
import { obtenerModuloTipo } from '@/services/tipos';

export type OpcionesMensajeroFalso = {
  buzonDemo: string;
  /** Correos de personas que reciben copia y aviso (ALLOWED_RECIPIENTS). Una lista vacía sigue vacía. */
  permitidos: string[];
  segundosSeguimiento?: number;
  urlBase: string;
};


function pasosDe(caso: Caso): PasoEnvio[] {
  const envio = caso.envio;
  const seguimiento = caso.seguimiento;
  return [
    { paso: 'pdf', ok: envio !== null, texto: 'PDF generado' },
    { paso: 'correo', ok: envio?.correo.estado === 'hecho', texto: envio ? `Correo enviado a ${envio.para}` : 'Correo sin enviar' },
    {
      paso: 'seguimiento',
      ok: seguimiento !== null,
      texto: seguimiento ? `Recordatorio para el ${fechaLarga(hoyEn(caso.pais ?? 'MX', new Date(seguimiento.programadoPara)))}` : 'Recordatorio sin programar',
    },
  ];
}

export function crearMensajeroFalso(o: OpcionesMensajeroFalso): { aprobarYEnviar: AprobarYEnviar; responderSeguimiento: ResponderSeguimiento } {
  const lista = new Set([o.buzonDemo, ...o.permitidos].map(c => c.trim().toLowerCase()));
  const permitido = (correo: string) => lista.has(correo.trim().toLowerCase());

  const aprobarYEnviar: AprobarYEnviar = async (casoId, cartaVersion, deps, personaNueva) => {
    const comprobar = async (): Promise<{ caso: Caso; listo: boolean }> => {
      const caso = await deps.casos.leer(casoId);
      if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');
      if (ESTADOS_ENVIADOS.includes(caso.estado)) return { caso, listo: true };
      if (caso.estado !== 'listo_para_aprobar' || caso.carta?.version !== cartaVersion) throw new ErrorReclamo('ESTADO_INVALIDO');
      return { caso, listo: false };
    };

    const primera = await comprobar();
    if (primera.listo) return { caso: primera.caso, pasos: pasosDe(primera.caso) };
    const candado = await deps.casos.tomarCandadoEnvio(casoId);
    if (candado === null) throw new ErrorReclamo('ENVIO_EN_CURSO');

    try {
      const segunda = await comprobar();
      if (segunda.listo) return { caso: segunda.caso, pasos: pasosDe(segunda.caso) };
      let caso = segunda.caso;
      const congelado = caso.envio?.cartaVersion === cartaVersion ? caso.envio : null;
      const persona = congelado?.persona ?? caso.persona ?? personaNueva;
      const pais = congelado?.pais ?? caso.pais;
      if (!persona) throw new ErrorReclamo('FALTA_PERSONA');
      if (!pais) throw new ErrorReclamo('DATOS_INVALIDOS');
      caso = { ...caso, persona, pais, carta: congelado?.carta ?? caso.carta };
      const carta = caso.carta!;
      if (congelado) {
        caso = await deps.casos.guardar(casoId, { persona, pais, carta });
        await registrarCorreoCaso(caso, deps);
      }

      if (congelado?.correo.estado !== 'hecho') {
        const problemas = obtenerModuloTipo(caso.tipo).validarCarta(caso, hoyEn(pais, deps.ahora()));
        if (problemas.length) throw new ErrorReclamo('CARTA_NO_VALIDA', { problemas });
      }
      const pdf = congelado?.pdfBase64 ? new Uint8Array(Buffer.from(congelado.pdfBase64, 'base64')) : await deps.pdf.generar(caso);
      const pdfSha256 = createHash('sha256').update(pdf).digest('hex');

      // Registro durable ANTES del efecto. Si había uno pendiente, se reutiliza tal cual.
      let envio: Envio = congelado ?? {
        modo: 'demo',
        cartaVersion,
        para: o.buzonDemo,
        asunto: carta.asunto,
        canalMostrado: caso.canal?.correo ?? caso.canal?.urlFormulario ?? null,
        copiaALaPersona: permitido(persona.correo),
        pdfSha256,
        correo: { estado: 'pendiente', clave: `correo:${casoId}:v${cartaVersion}`, idProveedor: null, en: null },
        enviadoEn: null,
        persona, pais, carta, pdfBase64: Buffer.from(pdf).toString('base64'),
      };
      envio = { ...envio, persona, pais, carta, pdfBase64: Buffer.from(pdf).toString('base64') };
      if (congelado?.correo.estado === 'fallo') envio = { ...envio, correo: { ...envio.correo, estado: 'pendiente', en: deps.ahora().toISOString() } };
      if (!congelado || !congelado.pdfBase64 || congelado.correo.estado === 'fallo') caso = await deps.casos.guardar(casoId, { envio, persona, pais, carta });

      if (!congelado) await registrarCorreoCaso(caso, deps);
      let correo = envio.correo;
      if (correo.estado !== 'hecho') {
        const boleta = obtenerModuloTipo(caso.tipo).adjuntaImagen === false ? null : await deps.casos.leerBoleta(casoId);
        try {
          const { id } = await deps.correo.enviar({
            para: envio.para,
            cc: envio.copiaALaPersona ? persona.correo : undefined,
            responderA: persona.correo,
            asunto: envio.asunto,
            texto:
              `[Demostración de Reclamo Listo. Canal real encontrado: ${envio.canalMostrado ?? 'ninguno'}. ` +
              `Este correo se envió a un buzón de prueba.]\n\n${carta.destinatario}\n\n${obtenerModuloTipo(caso.tipo).documento(caso, carta).parrafos.join('\n\n')}\n\n` +
              `${persona.nombre}\n${persona.correo}`,
            adjuntos: [
              { nombre: 'reclamo.pdf', mime: 'application/pdf', bytes: pdf },
              ...(boleta ? [{ nombre: `${nombreFotoDe(caso.tipo)}.jpg`, mime: boleta.mime, bytes: boleta.bytes }] : []),
            ],
            claveIdempotencia: correo.clave,
          });
          correo = { ...correo, estado: 'hecho', idProveedor: id, en: deps.ahora().toISOString() };
        } catch (e) {
          await deps.casos.guardar(casoId, { envio: { ...envio, correo: { ...correo, estado: 'fallo' } } });
          if (e instanceof ErrorReclamo && e.codigo === 'DESTINO_NO_PERMITIDO') throw e;
          throw new ErrorReclamo('CORREO_FALLO', { causa: e });
        }
      }
      const enviadoEn = correo.en ?? deps.ahora().toISOString();
      const envioHecho: Envio = { ...envio, correo, enviadoEn };
      caso = await deps.casos.guardar(casoId, { envio: envioHecho });

      const planAvisos = obtenerModuloTipo(caso.tipo).avisos(caso, {
        ahora: deps.ahora(), enviadoEn, urlBase: o.urlBase, segundosSeguimiento: o.segundosSeguimiento,
      });

      // Seguimiento: 5 días hábiles, o FOLLOWUP_SECONDS. Si un intento anterior ya lo guardó,
      // se reutiliza tal cual: la fecha no se recalcula en un reintento.
      let seguimiento: Seguimiento;
      if (caso.seguimiento) {
        seguimiento = caso.seguimiento;
      } else {
        const programado = planAvisos.programadoPara;
        seguimiento = {
          programadoPara: programado.toISOString(),
          aviso: permitido(persona.correo) && planAvisos.correo !== null
            ? { estado: 'pendiente', clave: `aviso:${casoId}`, idProveedor: null, en: null }
            : null,
          respuesta: 'pendiente',
          respondidoEn: null,
        };
        caso = await deps.casos.guardar(casoId, { seguimiento }); // registro durable ANTES del efecto
      }

      // Aviso: uno ya hecho se salta; uno pendiente se reintenta con exactamente los mismos datos
      // (misma clave, misma fecha, mismo texto). Uno fallido no se reintenta: no es fatal.
      if (seguimiento.aviso?.estado === 'pendiente' && planAvisos.correo) {
        let aviso = seguimiento.aviso;
        try {
          const { id } = await deps.correo.enviar({
            para: persona.correo,
            ...conBotonesSeguimiento(planAvisos.correo, caso, o.urlBase), // C6
            programarPara: new Date(seguimiento.programadoPara),
            claveIdempotencia: aviso.clave,
          });
          aviso = { ...aviso, estado: 'hecho', idProveedor: id, en: deps.ahora().toISOString() };
        } catch {
          aviso = { ...aviso, estado: 'fallo' };
        }
        seguimiento = { ...seguimiento, aviso };
        caso = await deps.casos.guardar(casoId, { seguimiento });
      }

      // Igual que el mensajero real: la queja queda con el nombre firmado y la fecha del envío.
      const escalamiento = escalamientoTrasEnvio(caso);
      caso = await deps.casos.guardar(casoId, { estado: 'enviado', ...(escalamiento ? { escalamiento } : {}) });
      return { caso, pasos: pasosDe(caso) };
    } finally {
      await deps.casos.soltarCandadoEnvio(casoId, candado);
    }
  };

  const responderSeguimiento: ResponderSeguimiento = async (casoId, respuesta, deps) => {
    const caso = await deps.casos.leer(casoId);
    if (!caso) throw new ErrorReclamo('CASO_NO_EXISTE');
    const destino = respuesta === 'resuelto' ? 'resuelto' : 'escalado';
    if (caso.estado === destino) return caso; // repetir la misma respuesta devuelve el caso tal cual
    if ((caso.estado !== 'enviado' && caso.estado !== 'toca_seguimiento') || !caso.seguimiento) {
      throw new ErrorReclamo('ESTADO_INVALIDO');
    }

    let aviso = caso.seguimiento.aviso;
    const sigueProgramado = aviso?.estado === 'hecho' && Date.parse(caso.seguimiento.programadoPara) > deps.ahora().getTime();
    if (aviso && (aviso.estado === 'pendiente' || sigueProgramado)) {
      if (aviso.idProveedor) await deps.correo.cancelar(aviso.idProveedor).catch(() => undefined);
      aviso = { ...aviso, estado: 'cancelado' };
    }
    return deps.casos.guardar(casoId, {
      estado: destino,
      seguimiento: { ...caso.seguimiento, aviso, respuesta, respondidoEn: deps.ahora().toISOString() },
      ...(respuesta === 'resuelto' ? {} : { escalamiento: escalamientoTrasEnvio(caso, respuesta) }),
    });
  };

  return { aprobarYEnviar, responderSeguimiento };
}
