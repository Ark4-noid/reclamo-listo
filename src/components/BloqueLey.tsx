import type { AnalisisDerecho, NormaVista, Pais } from '@/contracts';
import { FichaNorma } from './FichaNorma';
import { ADVERTENCIA_GARANTIA } from './textos';

type Props = {
  derecho: AnalisisDerecho; normas: readonly NormaVista[]; pais: Pais;
  /** La explicación ya se muestra en la tarjeta de veredicto: aquí no se repite. */
  sinExplicacion?: boolean;
};

/** Contenido de «Lo que dice la ley». El título lo pone la pantalla. */
export function BloqueLey({ derecho, normas, pais, sinExplicacion = false }: Props) {
  const fuera = derecho.escenario === 'fuera_de_alcance';
  const garantia = derecho.escenario === 'revisar_garantia';
  // Si la explicación ya trae la advertencia de la garantía, no se repite.
  const explicacionEsAdvertencia = garantia && derecho.explicacionSimple.includes('No podemos determinar');

  return (
    <>
      {fuera ? (
        <p className="rounded-md bg-turn-bg p-3 text-turn-fg">{derecho.motivoFueraDeAlcance ?? derecho.explicacionSimple}</p>
      ) : (
        <>
          {garantia && (
            <p className="rounded-md bg-turn-bg p-3 text-turn-fg">{explicacionEsAdvertencia ? derecho.explicacionSimple : ADVERTENCIA_GARANTIA[pais]}</p>
          )}
          {!explicacionEsAdvertencia && !sinExplicacion && <p>{derecho.explicacionSimple}</p>}
          {normas.length > 0 && (
            <ul className="flex flex-col gap-2">
              {normas.map(n => <FichaNorma key={n.id} norma={n} />)}
            </ul>
          )}
        </>
      )}

      {derecho.origen === 'reglas' && <p className="text-[15px] text-muted">Análisis con reglas fijas</p>}

      {derecho.advertencias.length > 0 && (
        <ul className="flex flex-col gap-1.5 rounded-md bg-turn-bg p-3 text-turn-fg">
          {derecho.advertencias.map(a => <li key={a}>{a}</li>)}
        </ul>
      )}
    </>
  );
}
