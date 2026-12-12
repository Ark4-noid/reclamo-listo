import { Clock } from 'lucide-react';
import type { CasoGuardado } from '@/contracts';
import { Boton } from '@/components/ui/Boton';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { teToca, tipoTexto, urlCaso, type EstadoFila } from './estadoCaso';

/** Columnas en escritorio: caso · estado · qué sigue · acción. En celular, tarjeta apilada. Sin ícono de tipo:
 *  el tipo ya va en texto junto al título (dirección v2 §11, menos íconos). */
export const COLUMNAS = 'lg:grid-cols-[minmax(0,1.5fr)_170px_minmax(0,2fr)_auto] lg:gap-4';

type Props = {
  caso: CasoGuardado;
  estado: EstadoFila | undefined;
  onQuitar: (caso: CasoGuardado) => void;
};

/** Una fila de «Mis casos». Si el caso venció, en lugar de «Abrir» ofrece «Quitar». */
export function FilaCaso({ caso, estado, onQuitar }: Props) {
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
      className={`grid grid-cols-[minmax(0,1fr)] items-center gap-x-3 gap-y-2 p-3.5 ${COLUMNAS}`}
    >

      <h3 className="min-w-0 text-[17px] font-bold break-words">
        {titulo} <span className="text-[14px] font-normal text-muted">· {tipo}</span>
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

      <div className="lg:justify-self-end">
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
