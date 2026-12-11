import type { EstadoSuscripcion } from '@/contracts';
import { Clock } from 'lucide-react';
import { ChipEstado, type EstadoChip } from '../ui/ChipEstado';
import { PASOS_BARRA_SUSCRIPCION } from './textosSuscripcion';

type Props = {
  servicio: string | null;
  /** Paso en curso, de 0 a 3. */
  actual: number;
  completo?: boolean;
  /** Estado de la pantalla, para el chip. `null` mientras se abre el registro. */
  estado: EstadoSuscripcion | null;
  /** Hay un error visible (de la corrida o de esta página). */
  conError?: boolean;
  /** «Decidir ahora» desde `vigilando`. */
  decidiendo?: boolean;
};

type Chip = { estado: EstadoChip; texto?: string; icono?: typeof Clock };

/** El chip dice en qué está el trámite: siempre ícono y palabra. */
export function chipDeSuscripcion(estado: EstadoSuscripcion | null, conError: boolean, decidiendo: boolean): Chip | null {
  if (conError) return { estado: 'problema' };
  switch (estado) {
    case null:
      return null;
    case 'recibido':
    case 'procesando':
      return { estado: 'preparacion' };
    case 'preparada':
      return { estado: 'te-toca' };
    case 'vigilando':
      return decidiendo ? { estado: 'te-toca' } : { estado: 'preparacion', texto: 'Vigilando', icono: Clock };
    case 'toca_decidir':
      return { estado: 'te-toca' };
    case 'solicitud_enviada':
      return { estado: 'enviado', texto: 'Solicitud enviada' };
    case 'mantenida':
      return { estado: 'resuelto', texto: 'Se mantiene' };
    case 'error':
      return { estado: 'problema' };
  }
}

/**
 * El símbolo con campana ya va en el encabezado del sitio (MarcoSitio lo elige por la ruta).
 * Bajo él: «Tu suscripción a {servicio}», el chip de estado y la barra de cuatro
 * pasos. En celular la barra dice solo el paso actual; desde 1024 px, los cuatro nombres.
 */
export function EncabezadoSuscripcion({ servicio, actual, completo = false, estado, conError = false, decidiendo = false }: Props) {
  const chip = chipDeSuscripcion(estado, conError, decidiendo);
  const nombreActual = PASOS_BARRA_SUSCRIPCION[actual] ?? PASOS_BARRA_SUSCRIPCION[0];

  return (
    <div className="mx-auto grid w-full max-w-[1120px] gap-2.5 px-4 pt-3 md:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)] lg:items-center lg:gap-6 lg:px-8 lg:pt-4">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <p className="mr-auto min-w-0 font-display text-lg leading-tight font-bold tracking-[-0.01em] break-words">
          {servicio ? `Tu suscripción a ${servicio}` : 'Tu suscripción'}
        </p>
        {chip && <ChipEstado estado={chip.estado} texto={chip.texto} icono={chip.icono} />}
      </div>

      <div className="grid gap-1.5">
        <ol className="grid grid-cols-4 gap-1.5" aria-label="Pasos de tu registro">
          {PASOS_BARRA_SUSCRIPCION.map((nombre, i) => {
            const hecho = i < actual || (completo && i === actual);
            const enCurso = i === actual && !completo;
            return (
              <li key={nombre} aria-current={enCurso ? 'step' : undefined} className="grid gap-1.5">
                <span aria-hidden className={`h-1.5 rounded-full ${hecho ? 'bg-primary' : enCurso ? 'bg-accent' : 'bg-line'}`} />
                <span className={`text-[14px] leading-tight max-lg:sr-only ${enCurso ? 'font-bold text-text' : 'text-muted'}`}>
                  {nombre}
                  {hecho && <span className="sr-only"> (hecho)</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <p aria-hidden className="text-[14px] text-muted lg:hidden">
          Paso {actual + 1} de 4 · <b className="text-text">{nombreActual}</b>
        </p>
      </div>
    </div>
  );
}
