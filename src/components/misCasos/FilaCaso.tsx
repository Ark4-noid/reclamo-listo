import { Bell, Clock, CreditCard, Plane, Ticket, type LucideIcon } from 'lucide-react';
import type { CasoGuardado } from '@/contracts';
import { Boton } from '@/components/ui/Boton';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { teToca, tipoTexto, urlCaso, type EstadoFila } from './estadoCaso';

const ICONOS: Record<NonNullable<CasoGuardado['subtipo']>, LucideIcon> = {
  defecto: Ticket, retracto: Ticket, plazos: Clock, vuelo: Plane, cobro: CreditCard,
};

function iconoDe(c: CasoGuardado): LucideIcon {
  if (c.tipo === 'suscripcion') return Bell;
  return c.subtipo ? ICONOS[c.subtipo] : Ticket;
}

/** Columnas en escritorio: ícono · caso · estado · qué sigue · acción. En celular, tarjeta apilada. */
export const COLUMNAS = 'lg:grid-cols-[44px_minmax(0,1.5fr)_170px_minmax(0,2fr)_auto] lg:gap-4';

type Props = {
  caso: CasoGuardado;
  estado: EstadoFila | undefined;
  onQuitar: (caso: CasoGuardado) => void;
};

/** Una fila de «Mis casos». Si el caso venció, en lugar de «Abrir» ofrece «Quitar». */
export function FilaCaso({ caso, estado, onQuitar }: Props) {
  const Icono = iconoDe(caso);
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
      className={`grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-3.5 ${COLUMNAS}`}
    >
      <span className="row-span-3 grid size-11 place-items-center self-start rounded-full bg-primary-soft text-primary lg:row-span-1 lg:self-center">
        <Icono aria-hidden className="size-[22px]" />
      </span>

      <h3 className="min-w-0 text-[17px] font-bold break-words">
        {titulo} <span className="text-[14px] font-normal text-muted">· {tipo}</span>
      </h3>

      <div className="col-start-2 lg:col-start-auto">
        {estado?.tipo === 'listo' && (
          <ChipEstado estado={estado.chip} texto={estado.chipTexto} icono={estado.vigilando ? Clock : undefined} />
        )}
        {vencido && <ChipEstado estado="inactivo" texto="Venció" icono={Clock} />}
        {estado?.tipo === 'sin-datos' && <ChipEstado estado="inactivo" texto="Sin datos" />}
        {(!estado || estado.tipo === 'cargando') && <ChipEstado estado="inactivo" texto="Revisando…" />}
      </div>

      <p className="col-start-2 text-[15px] text-muted lg:col-start-auto">
        {estado?.tipo === 'listo' && estado.siguiente}
        {vencido && 'Este caso ya no está guardado.'}
        {estado?.tipo === 'sin-datos' && 'No pudimos ver su estado ahora. Ábrelo para revisarlo.'}
      </p>

      <div className="col-start-2 lg:col-start-auto lg:justify-self-end">
        {vencido ? (
          <Boton variante="secundario" pequeno onClick={() => onQuitar(caso)} aria-label={`Quitar ${titulo} de este dispositivo`}>
            Quitar
          </Boton>
        ) : (
          <EnlaceBoton href={urlCaso(caso)} variante="secundario" pequeno aria-label={`Abrir ${titulo}`}>
            Abrir
          </EnlaceBoton>
        )}
      </div>
    </Tarjeta>
  );
}
