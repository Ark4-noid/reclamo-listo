import { Check, Send } from 'lucide-react';
import { PasosEnvio } from '../PasosEnvio';
import { Boton } from '../ui/Boton';
import type { EstadoEnvio } from '../useCaso';

type Props = {
  envio: EstadoEnvio;
  texto: string;
  deshabilitado: boolean;
  /** «Te falta: …» o la línea del recordatorio. */
  nota: string;
  onAprobar: () => void;
};

/** El único botón principal de la pantalla, con lo que pasa al tocarlo. Va una sola vez en la página. */
export function AccionAprobar({ envio, texto, deshabilitado, nota, onAprobar }: Props) {
  const enviando = envio.fase === 'enviando' || envio.fase === 'hecho';
  const enCurso = envio.fase === 'fallo' && envio.codigo === 'ENVIO_EN_CURSO';
  // FALTA_PERSONA se muestra en la tarjeta, junto a los campos.
  const fallo = envio.fase === 'fallo' && !enCurso && envio.codigo !== 'FALTA_PERSONA' ? envio : null;

  return (
    <div className="flex flex-col gap-2.5">
      {enviando && <PasosEnvio resultado={envio.fase === 'hecho' ? envio.pasos : null} />}
      {enCurso && <p role="status" className="aviso-ambar">Ya estamos enviando tu reclamo.</p>}
      {fallo && (
        <p role="alert" className="aviso-rojo">
          {fallo.codigo === 'CORREO_FALLO' ? 'No pudimos enviar el correo. Tu carta está guardada.' : fallo.mensaje}
        </p>
      )}
      <Boton
        variante="primario"
        bloque
        className="rl-btn--aprobar"
        onClick={onAprobar}
        disabled={deshabilitado || enviando || enCurso}
        aria-busy={envio.fase === 'enviando' || undefined}
        aria-describedby="nota-aprobar"
      >
        {envio.fase === 'hecho' ? <Check aria-hidden strokeWidth={2.5} className="rl-visto" /> : <Send aria-hidden strokeWidth={2} />}
        {texto}
      </Boton>
      <p id="nota-aprobar" className="rl-help text-center lg:text-left">{nota}</p>
    </div>
  );
}
