import type { CSSProperties } from 'react';
import { Check, CircleAlert, LoaderCircle, TriangleAlert } from 'lucide-react';
import type { Pais } from '@/contracts';
import { ChipEstado, type EstadoChip } from '@/components/ui/ChipEstado';
import { Personaje, colorPersonaje } from './marca/Personaje';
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

type Props = {
  tarjeta: Tarjeta;
  pais: Pais;
  /** Nivel del nombre: un nivel bajo el título de su etapa (h3 bajo un h2, h4 bajo un h3). */
  titulo?: 'h3' | 'h4';
  /** Oficio propio del trámite (suscripciones). Sin él, el oficio del caso según el país. */
  oficio?: string;
  /** Rótulo del resultado («Servicio de demostración», «Por reglas»…), junto a su texto. */
  rotulo?: string | null;
};

/**
 * Tarjeta de un integrante del equipo (.rl-agent) con sus pasos, avisos y resultado. Marca 2.0: la activa lleva el
 * anillo del color de su agente, la lista conserva su tinte y la que espera va en gris legible, sin opacidad.
 */
export function TarjetaAgente({ tarjeta, pais, titulo: Titulo = 'h3', oficio, rotulo }: Props) {
  const agente = AGENTES[tarjeta.agente];
  const { estado } = tarjeta;
  const trabajando = estado === 'trabajando';
  // Un aviso sin estado de problema es un respaldo: la tarjeta queda marcada en maíz y el flujo sigue.
  const respaldo = tarjeta.aviso !== null && estado !== 'problema';
  const { color, tinte } = colorPersonaje(tarjeta.agente);
  const conDetalle = tarjeta.pasos.length > 0 || tarjeta.aviso || tarjeta.resultado || (trabajando && tarjeta.actividad);

  return (
    <article
      data-estado={estado}
      // El color y el tinte del agente: el anillo de la activa, el avatar y el fondo del resultado (globals.css, bloque B).
      style={{ '--rl-ag': color, '--rl-av-bg': tinte } as CSSProperties}
      className={[
        'rl-card rl-agent min-w-0',
        ANILLO[estado],
        respaldo && 'rl-card--turn',
        estado === 'problema' && 'border-error-fg',
      ].filter(Boolean).join(' ')}
    >
      {/* Avatar, nombre y chip en una fila que se parte: si el texto crece (200 %) o la tarjeta es angosta,
          el chip baja a su propia línea y el nombre y el oficio conservan su ancho de lectura. */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="rl-av shrink-0">
          <Personaje agente={tarjeta.agente} />
        </span>
        <div className="min-w-0 flex-1 basis-[11ch]">
          <Titulo className="rl-agent-n break-words">{agente.nombre}</Titulo>
          <p className="rl-agent-o">{oficio ?? oficioDe(tarjeta.agente, pais)}</p>
        </div>
        <ChipEstado
          estado={CHIP[estado]}
          texto={ESTADO_TARJETA[estado]}
          icono={estado === 'listo' ? Check : estado === 'problema' ? CircleAlert : undefined}
          className="shrink-0"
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
                      className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${enCurso ? 'bg-primary text-on-primary' : 'bg-surface-2 text-text'}`}
                    >
                      {paso.herramienta
                        ? <IconoHerramienta herramienta={paso.herramienta} />
                        : <span aria-hidden className="size-1.5 rounded-full bg-current" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      {paso.herramienta && (
                        <p className="text-[14px] leading-snug font-bold text-muted">{HERRAMIENTA_NOMBRE[paso.herramienta]}</p>
                      )}
                      <p className="leading-snug break-words">{paso.texto}</p>
                      {paso.enlace && (
                        <a href={paso.enlace} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold break-all text-[15px] text-text underline underline-offset-4">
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
            <p className={`flex animate-aparecer items-start gap-2 rounded-md p-3 ${estado === 'problema' ? 'bg-error-bg text-error-fg' : 'bg-turn-bg text-turn-fg'}`}>
              <TriangleAlert aria-hidden className="mt-0.5 size-[18px] shrink-0" />
              <span>{tarjeta.aviso}</span>
            </p>
          )}

          {tarjeta.resultado && (
            <div className="animate-aparecer rounded-md p-3 text-text" style={{ background: tinte }}>
              <p className="font-bold text-text">{tarjeta.resultado.texto}</p>
              {rotulo && <p className="mt-1.5 inline-flex rounded-full bg-turn-bg px-2.5 py-1 text-[14px] leading-tight font-bold text-turn-fg">{rotulo}</p>}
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
