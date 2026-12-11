import { ETAPAS, estadoEtapa, type Tablero } from '../reductorEventos';
import { AGENTES, ETAPA_NOMBRE } from '../textos';
import { LineaResumen } from './LineaResumen';
import { NumeroEtapa } from './NumeroEtapa';

type Props = { tablero: Tablero };

/** Las tres etapas como línea vertical (columna izquierda en escritorio). Las terminadas muestran su resumen. */
export function IndiceEtapas({ tablero }: Props) {
  return (
    <ol aria-label="Etapas del equipo" className="rl-rail flex flex-col gap-2.5 [--rail-gap:10px]">
      {ETAPAS.map((etapa, i) => {
        const estado = estadoEtapa(tablero, etapa.id);
        const nombre = ETAPA_NOMBRE[etapa.id];
        const tarjetas = etapa.agentes.map(a => tablero.tarjetas[a]);
        return (
          <li key={etapa.id} aria-current={estado === 'activa' ? 'step' : undefined} data-etapa={estado} className="rl-rail-i flex flex-col gap-2.5">
            <p className={`flex items-center gap-2.5 text-[15px] font-bold ${estado === 'pendiente' ? 'text-muted' : 'text-text'}`}>
              <NumeroEtapa numero={i + 1} estado={estado} />
              <span>
                {nombre}
                {estado === 'pendiente' && <span className="font-normal"> · {tarjetas.map(t => AGENTES[t.agente].nombre).join(' · ')}</span>}
                <span className="sr-only">{estado === 'cerrada' ? ' (terminada)' : estado === 'activa' ? ' (en curso)' : ' (todavía no empieza)'}</span>
              </span>
            </p>
            {estado === 'cerrada' && (
              <div className="rl-card divide-y divide-line text-[15px]">
                {tarjetas.map(t => (
                  <p key={t.agente} className="px-3.5 py-2.5"><LineaResumen tarjeta={t} /></p>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
