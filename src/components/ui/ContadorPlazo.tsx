import type { ReactNode } from 'react';
import { fechaCorta } from '@/lib/fechas';
import { porcentajeRestante } from './barraPlazo';
import { ChipEstado } from './ChipEstado';

export type EstadoContador = 'normal' | 'por_vencer' | 'vencido';

type Props = {
  /** Nombre del plazo, si hay varios en la lista («Reclamar si falla»). */
  titulo?: string;
  /** Días que quedan. Con null, cero o menos, no se escribe la cifra. */
  dias: number | null;
  /** Completa la frase: «para reclamar». */
  para?: string;
  /** La fecha con su certeza, ya redactada: «Al menos hasta el 23 de enero de 2027». */
  fecha: string;
  /** «Estimación: no contamos feriados.» */
  nota?: string;
  /** Inicio y fin del plazo (AAAA-MM-DD). Con los dos y los días, se dibuja la barra. */
  desde?: string | null;
  vence?: string | null;
  estado?: EstadoContador;
  /** Cifra de 38 px (46 px en escritorio), para la tarjeta de veredicto. Sin esto, 28 px. */
  grande?: boolean;
  /** Enlace a la ley que respalda el plazo; va en su propia línea, con 44 px de alto para tocarlo. */
  children?: ReactNode;
  className?: string;
};

/**
 * Contador de plazo (libro de marca 2.0): «Te quedan 42 días para reclamar», la fecha con su certeza y,
 * si se conoce el inicio, una barra con las dos fechas en los extremos. El relleno muestra lo que queda.
 * La barra es decorativa (`aria-hidden`): todo lo que dice está en el texto.
 */
export function ContadorPlazo({ titulo, dias, para, fecha, nota, desde, vence, estado = 'normal', grande, children, className }: Props) {
  const quedan = dias !== null && dias > 0 && estado !== 'vencido' ? dias : null;
  const resto = quedan !== null && desde && vence ? porcentajeRestante(desde, vence, quedan) : null;
  return (
    <div data-contador-plazo={estado} className={['flex min-w-0 flex-col gap-1.5', className].filter(Boolean).join(' ')}>
      {titulo && <p className="font-bold break-words">{titulo}</p>}
      {estado === 'por_vencer' && <ChipEstado estado="te-toca" className="self-start" />}
      {estado === 'vencido' && <ChipEstado estado="problema" className="self-start" />}
      {quedan !== null && (
        <p className="text-base text-text">
          {quedan === 1 ? 'Te queda' : 'Te quedan'}{' '}
          <span className={`font-display font-normal tabular-nums ${grande ? 'text-[38px] leading-[1.05] lg:text-[46px]' : 'text-[28px] leading-[1.1]'}`}>
            {quedan} {quedan === 1 ? 'día' : 'días'}
          </span>
          {para && <> {para}</>}
        </p>
      )}
      <p className="text-[15px] text-muted">{fecha}</p>
      {nota && <p className="text-[15px] text-muted">{nota}</p>}
      {children && <div className="text-[15px]">{children}</div>}
      {resto !== null && desde && vence && (
        <div aria-hidden className="mt-1 flex flex-col gap-1">
          <div className="flex h-2 justify-end overflow-hidden rounded-full bg-surface-2">
            <span
              className="h-full rounded-full"
              style={{ width: `${resto}%`, background: estado === 'por_vencer' ? 'var(--ui-turn-fg)' : 'var(--ui-ag-derechos)' }}
            />
          </div>
          <div className="flex justify-between text-[14px] text-muted">
            <span>{fechaCorta(desde)}</span>
            <span>{fechaCorta(vence)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
