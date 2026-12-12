import type { ReactNode } from 'react';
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
  /** Acción secundaria junto al botón («Editar la carta»). Nunca otro botón primario. */
  secundario?: ReactNode;
};

/**
 * El único botón principal de la pantalla, con lo que pasa al tocarlo. Va una sola vez en la página.
 * Si hay acción secundaria, va a su izquierda, con borde: el par «Editar la carta» + «Aprobar y enviar».
 */
export function AccionAprobar({ envio, texto, deshabilitado, nota, onAprobar, secundario }: Props) {
  const enviando = envio.fase === 'enviando' || envio.fase === 'hecho';
  const enCurso = envio.fase === 'fallo' && envio.codigo === 'ENVIO_EN_CURSO';
  // FALTA_PERSONA se muestra en la tarjeta, junto a los campos.
  const fallo = envio.fase === 'fallo' && !enCurso && envio.codigo !== 'FALTA_PERSONA' ? envio : null;

  return (
    <div className="flex flex-col gap-2.5">
      {enviando && <PasosEnvio resultado={envio.fase === 'hecho' ? envio.pasos : null} />}
      {enCurso && <p role="status" className="rounded-md bg-turn-bg p-3 text-turn-fg">Ya estamos enviando tu reclamo.</p>}
      {fallo && (
        <p role="alert" className="rounded-md bg-error-bg p-3 text-error-fg">
          {fallo.codigo === 'CORREO_FALLO' ? 'No pudimos enviar el correo. Tu carta está guardada.' : fallo.mensaje}
        </p>
      )}
      <div className={secundario ? 'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5' : undefined}>
      {secundario}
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
      </div>
      <p id="nota-aprobar" className="rl-help text-center lg:text-left">{nota}</p>
    </div>
  );
}
