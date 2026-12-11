import { Plane } from 'lucide-react';
import type { Vuelo } from '@/contracts';
import { fechaSinAnio } from '@/lib/fechas';
import { TEXTO_ELECCION } from '@/services/vuelos/datos';
import { Kicker } from '../caso/Kicker';
import { Tarjeta } from '../ui/Tarjeta';

type Props = { vuelo: Vuelo };

const DEMORA: Record<string, string> = {
  menos_de_1h: 'Retraso de menos de 1 h', de_1_a_2h: 'Retraso de 1 a 2 h', de_2_a_4h: 'Retraso de 2 a 4 h',
  exactamente_4h: 'Retraso de 4 h exactas', mas_de_4h: 'Retraso de más de 4 h',
};

/** «Lo que entendimos» del vuelo: ruta, número, fecha, qué pasó y qué eligió la persona. */
export function DatosVuelo({ vuelo }: Props) {
  const s = vuelo.situacion;
  const paso = s?.tipo === 'cancelacion' ? 'Cancelado'
    : vuelo.compensacion ? DEMORA[vuelo.compensacion.tramo] ?? 'Retrasado' : 'Retrasado';
  const filas: [string, string][] = [
    ['Vuelo', vuelo.numero], ['Fecha', fechaSinAnio(vuelo.fecha)], ['Qué pasó', paso],
    ...(s && s.eleccion !== 'no_eligio' ? [['Elegiste', TEXTO_ELECCION[s.eleccion]] as [string, string]] : []),
  ];
  return (
    <Tarjeta como="section" aria-labelledby="titulo-datos-vuelo" className="grid gap-3">
      <Kicker id="titulo-datos-vuelo">Lo que entendimos</Kicker>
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
    </Tarjeta>
  );
}
