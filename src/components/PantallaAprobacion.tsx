'use client';

import { AVISO_LEGAL, type Caso } from '@/contracts';
import { fechaSinAnio } from '@/lib/fechas';
import { BloqueCanal } from './BloqueCanal';
import { BloqueLey } from './BloqueLey';
import { HojaCarta } from './HojaCarta';
import { PasosEnvio } from './PasosEnvio';
import { ResumenHechos } from './ResumenHechos';
import { urlPdf } from './clienteApi';
import { fechaRecordatorio as diaRecordatorio } from './recordatorio';
import { tuComprobante } from './textos';
import type { EstadoEnvio } from './useCaso';

type Props = {
  caso: Caso;
  /** Fecha del recordatorio que prevé el servidor; null si no la entrega. */
  seguimientoPrevisto: string | null;
  envio: EstadoEnvio;
  onAprobar: () => void;
};

export function PantallaAprobacion({ caso, seguimientoPrevisto, envio, onAprobar }: Props) {
  const { hechos, derecho, canal, carta } = caso;
  if (!hechos || !derecho || !canal || !carta) return null;

  const pais = caso.pais ?? hechos.pais;
  const persona = caso.persona ?? { nombre: '[Tu nombre]', correo: '' };
  const porCorreo = canal.tipo === 'correo';
  const enviando = envio.fase === 'enviando' || envio.fase === 'hecho';
  const enCurso = envio.fase === 'fallo' && envio.codigo === 'ENVIO_EN_CURSO';
  const fallo = envio.fase === 'fallo' && !enCurso ? envio : null;
  const fechaRecordatorio = fechaSinAnio(diaRecordatorio(pais, seguimientoPrevisto, new Date()));

  const textoBoton = fallo
    ? 'Intentar de nuevo'
    : porCorreo ? 'Aprobar y enviar' : 'Guardar mi reclamo y descargar la carta';

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <h1 className="text-2xl font-bold leading-tight">Tu reclamo está listo. Revísalo.</h1>

      <ResumenHechos hechos={hechos} />
      <BloqueLey derecho={derecho} normas={caso.normas} pais={pais} />
      <BloqueCanal canal={canal} tienda={hechos.tienda} />
      <HojaCarta carta={carta} persona={persona} pais={pais} />

      <a href={urlPdf(caso.id)} target="_blank" rel="noopener noreferrer" className="enlace self-start">Ver PDF</a>

      <div className="flex flex-col gap-3">
        {enviando && <PasosEnvio resultado={envio.fase === 'hecho' ? envio.pasos : null} />}

        {enCurso && <p role="status" className="aviso-ambar">Ya estamos enviando tu reclamo.</p>}
        {fallo && (
          <p role="alert" className="aviso-rojo">
            {fallo.codigo === 'CORREO_FALLO' ? 'No pudimos enviar el correo. Tu carta está guardada.' : fallo.mensaje}
          </p>
        )}

        <button type="button" className="boton" onClick={onAprobar} disabled={enviando || enCurso}>
          {textoBoton}
        </button>
        <p className="text-center text-tinta-suave">
          Enviaremos la carta con {tuComprobante(pais)} adjunto. El {fechaRecordatorio} te recordamos revisar si te respondieron.
        </p>
      </div>

      <p className="border-t border-borde pt-4 text-[15px] text-tinta-suave">{AVISO_LEGAL}</p>
    </div>
  );
}
