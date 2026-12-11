import { Plane } from 'lucide-react';
import type { Vuelo } from '@/contracts';
import { fechaSinAnio } from '@/lib/fechas';
import { TEXTO_ELECCION } from '@/services/vuelos/datos';

type Props = { vuelo: Vuelo };

const DEMORA: Record<string, string> = {
  menos_de_1h: 'Retraso de 1 h o menos', de_1_a_2h: 'Retraso de más de 1 h, hasta 2 h', de_2_a_4h: 'Retraso de más de 2 h y menos de 4 h',
  exactamente_4h: 'Retraso de 4 h exactas', mas_de_4h: 'Retraso de más de 4 h',
};

/** Contenido de «Lo que entendimos» de un vuelo (va en el hueco hechosTipo de la aprobación): ruta, número, fecha, qué pasó y qué eligió. */
export function DatosVuelo({ vuelo }: Props) {
  const s = vuelo.situacion;
  const paso = s?.tipo === 'cancelacion' ? 'Cancelado'
    : vuelo.compensacion ? DEMORA[vuelo.compensacion.tramo] ?? 'Retrasado' : 'Retrasado';
  const filas: [string, string][] = [
    ['Aerolínea', vuelo.aerolinea], ['Vuelo', vuelo.numero], ['Fecha', fechaSinAnio(vuelo.fecha)], ['Qué pasó', paso],
    ...(s && s.eleccion !== 'no_eligio' ? [['Elegiste', TEXTO_ELECCION[s.eleccion]] as [string, string]] : []),
  ];
  return (
    <div className="grid gap-3" data-datos-vuelo>
      <p className="flex flex-wrap items-center gap-2.5 font-bold">
        <span>{vuelo.origen}</span>
        <Plane aria-hidden className="size-[18px] text-muted" />
        <span className="sr-only">a</span>
        <span>{vuelo.destino}</span>
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta}>
            <dt className="text-[15px] text-muted">{etiqueta}</dt>
            <dd className="font-medium break-words">{valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
