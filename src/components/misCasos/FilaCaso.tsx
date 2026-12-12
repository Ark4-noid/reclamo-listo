import Link from 'next/link';
import { ChevronRight, Clock } from 'lucide-react';
import type { CasoGuardado } from '@/contracts';
import { Boton } from '@/components/ui/Boton';
import { enfocarTitulo } from '@/components/foco';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { teToca, tipoTexto, urlCaso, type EstadoFila } from './estadoCaso';

/** Escritorio: caso · estado · siguiente paso · flecha. En celular, apilado. Sin cuadro de iniciales ni ícono de tipo. */
const COLUMNAS = 'lg:grid-cols-[minmax(0,1.5fr)_170px_minmax(0,2fr)_auto] lg:gap-4';

type Props = {
  caso: CasoGuardado;
  estado: EstadoFila | undefined;
  /** Fecha (y hora) en que se guardó: solo cuando otro caso de la lista se llama igual. */
  distintivo?: string;
  onQuitar: (caso: CasoGuardado) => void;
};

/**
 * Una fila de «Mis casos» (libro de marca 2.0): título y tipo, chip con ícono y palabra, y el siguiente paso.
 * Toda la fila abre el caso (el enlace del título se estira sobre la tarjeta). Si el caso venció no hay nada
 * que abrir: la fila ofrece «Quitar».
 */
export function FilaCaso({ caso, estado, distintivo, onQuitar }: Props) {
  const tipo = tipoTexto(caso);
  const titulo = caso.titulo || 'Caso nuevo';
  const vencido = estado?.tipo === 'vencido';

  return (
    <Tarjeta
      como="li"
      turno={teToca(estado)}
      relleno={false}
      data-caso={caso.id}
      data-estado={estado?.tipo === 'listo' ? estado.chip : estado?.tipo ?? 'cargando'}
      className={`relative grid grid-cols-[minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-4 ${vencido ? '' : 'hover:bg-surface-2'} ${COLUMNAS}`}
    >
      <h3 className="min-w-0 font-sans text-[17px] leading-snug font-bold break-words">
        {vencido
          ? titulo
          : <Link href={urlCaso(caso)} className="after:absolute after:inset-0 after:rounded-[inherit]">{titulo}</Link>}
        {' '}<span className="text-[14px] font-normal text-muted">· {tipo}{distintivo && ` · ${distintivo}`}</span>
      </h3>

      <div>
        {estado?.tipo === 'listo' && (
          <ChipEstado estado={estado.chip} texto={estado.chipTexto} icono={estado.vigilando ? Clock : undefined} />
        )}
        {vencido && <ChipEstado estado="inactivo" texto="Venció" icono={Clock} />}
        {estado?.tipo === 'sin-datos' && <ChipEstado estado="inactivo" texto="Sin datos" />}
        {(!estado || estado.tipo === 'cargando') && <ChipEstado estado="inactivo" texto="Revisando…" />}
      </div>

      <p className="text-[15px] text-muted">
        {estado?.tipo === 'listo' && estado.siguiente}
        {vencido && 'Este caso ya no está guardado.'}
        {estado?.tipo === 'sin-datos' && 'No pudimos ver su estado ahora. Ábrelo para revisarlo.'}
      </p>

      {vencido ? (
        <Boton variante="secundario" pequeno className="justify-self-start lg:justify-self-end" onClick={() => { onQuitar(caso); enfocarTitulo(); /* N5: la fila desaparece con su botón */ }} aria-label={`Quitar ${titulo} de este dispositivo`}>
          Quitar
        </Boton>
      ) : (
        <ChevronRight aria-hidden className="hidden size-5 text-muted lg:block" />
      )}
    </Tarjeta>
  );
}
