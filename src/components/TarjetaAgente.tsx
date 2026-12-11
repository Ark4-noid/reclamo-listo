import { Check, CircleAlert, LoaderCircle, TriangleAlert } from 'lucide-react';
import type { Pais } from '@/contracts';
import { ChipEstado, type EstadoChip } from '@/components/ui/ChipEstado';
import { IconoAgente } from './caso/IconoAgente';
import { IconoHerramienta } from './IconoHerramienta';
import type { EstadoTarjeta, Tarjeta } from './reductorEventos';
import { AGENTES, ESTADO_TARJETA, HERRAMIENTA_NOMBRE, dominioDe, oficioDe } from './textos';

// Estado de la tarjeta → chip de marca: siempre ícono y palabra.
const CHIP: Readonly<Record<EstadoTarjeta, EstadoChip>> = {
  espera: 'inactivo',
  trabajando: 'preparacion',
  listo: 'resuelto',
  problema: 'problema',
};

const ANILLO: Readonly<Record<EstadoTarjeta, string>> = {
  espera: '',
  trabajando: 'is-working',
  listo: 'is-done',
  problema: '',
};

type Props = { tarjeta: Tarjeta; pais: Pais };

/** Tarjeta de un integrante del equipo (.rl-agent del boceto) con sus pasos, avisos y resultado. */
export function TarjetaAgente({ tarjeta, pais }: Props) {
  const agente = AGENTES[tarjeta.agente];
  const { estado } = tarjeta;
  const trabajando = estado === 'trabajando';
  // Un aviso sin estado de problema es un respaldo: la tarjeta queda marcada en maíz y el flujo sigue.
  const respaldo = tarjeta.aviso !== null && estado !== 'problema';
  const conDetalle = tarjeta.pasos.length > 0 || tarjeta.aviso || tarjeta.resultado || (trabajando && tarjeta.actividad);

  return (
    <article
      data-estado={estado}
      className={[
        'rl-card rl-agent min-w-0',
        ANILLO[estado],
        respaldo && 'rl-card--turn',
        estado === 'problema' && 'border-error-fg',
      ].filter(Boolean).join(' ')}
    >
      <header className="rl-agent-h">
        <span className="rl-av">
          <IconoAgente agente={tarjeta.agente} />
        </span>
        <div className="min-w-0">
          <h4 className="rl-agent-n">{agente.nombre}</h4>
          <p className="rl-agent-o">{oficioDe(tarjeta.agente, pais)}</p>
        </div>
        <ChipEstado
          estado={CHIP[estado]}
          texto={ESTADO_TARJETA[estado]}
          icono={estado === 'listo' ? Check : estado === 'problema' ? CircleAlert : undefined}
        />
      </header>

      {conDetalle && (
        <div className="flex flex-col gap-3 border-t border-line pt-3">
          {trabajando && tarjeta.actividad && tarjeta.pasos.length === 0 && (
            <p className="animate-aparecer">{tarjeta.actividad}</p>
          )}

          {tarjeta.pasos.length > 0 && (
            <ol className="flex flex-col gap-2.5">
              {tarjeta.pasos.map((paso, i) => {
                const enCurso = trabajando && i === tarjeta.pasos.length - 1;
                return (
                  <li key={paso.seq} className="flex animate-aparecer items-start gap-2.5">
                    <span
                      className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-sm ${enCurso ? 'bg-primary text-on-primary' : 'bg-primary-soft text-primary'}`}
                    >
                      {paso.herramienta
                        ? <IconoHerramienta herramienta={paso.herramienta} />
                        : <span aria-hidden className="size-1.5 rounded-full bg-current" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      {paso.herramienta && (
                        <p className="text-[13px] font-bold tracking-wide text-primary uppercase">{HERRAMIENTA_NOMBRE[paso.herramienta]}</p>
                      )}
                      <p className="leading-snug break-words">{paso.texto}</p>
                      {paso.enlace && (
                        <a href={paso.enlace} target="_blank" rel="noopener noreferrer" className="enlace break-all text-[15px]">
                          {dominioDe(paso.enlace)}
                        </a>
                      )}
                    </div>
                    {enCurso
                      ? <LoaderCircle aria-hidden className="mt-1.5 size-4 shrink-0 animate-spin text-primary motion-reduce:animate-none" />
                      : <Check aria-hidden className="mt-1.5 size-4 shrink-0 text-done-fg" strokeWidth={3} />}
                  </li>
                );
              })}
            </ol>
          )}

          {tarjeta.aviso && (
            <p className={`flex animate-aparecer items-start gap-2 ${estado === 'problema' ? 'aviso-rojo' : 'aviso-ambar'}`}>
              <TriangleAlert aria-hidden className="mt-0.5 size-[18px] shrink-0" />
              <span>{tarjeta.aviso}</span>
            </p>
          )}

          {tarjeta.resultado && (
            <div className="animate-aparecer rounded-md bg-primary-soft p-3">
              <p className="font-bold text-text">{tarjeta.resultado.texto}</p>
              {tarjeta.resultado.datos.length > 0 && (
                <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5">
                  {tarjeta.resultado.datos.map(dato => (
                    <div key={dato.etiqueta} className="contents">
                      <dt className="text-muted">{dato.etiqueta}</dt>
                      <dd className="min-w-0 font-bold break-words">{dato.valor}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
