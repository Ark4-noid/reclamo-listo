import { Scale } from 'lucide-react';
import type { AnalisisDerecho, NormaVista, Pais } from '@/contracts';
import { FichaNorma } from './FichaNorma';
import { TituloBloque } from './TituloBloque';
import { ADVERTENCIA_GARANTIA } from './textos';

type Props = { derecho: AnalisisDerecho; normas: readonly NormaVista[]; pais: Pais };

export function BloqueLey({ derecho, normas, pais }: Props) {
  const fuera = derecho.escenario === 'fuera_de_alcance';
  const garantia = derecho.escenario === 'revisar_garantia';
  // Si la explicación ya trae la advertencia de la garantía, no se repite.
  const explicacionEsAdvertencia = garantia && derecho.explicacionSimple.includes('No podemos determinar');

  return (
    <section className="bloque flex flex-col gap-3" aria-labelledby="titulo-ley">
      <TituloBloque id="titulo-ley" icono={Scale}>Lo que dice la ley</TituloBloque>

      {fuera ? (
        <p className="aviso-ambar">{derecho.motivoFueraDeAlcance ?? derecho.explicacionSimple}</p>
      ) : (
        <>
          {garantia && (
            <p className="aviso-ambar">{explicacionEsAdvertencia ? derecho.explicacionSimple : ADVERTENCIA_GARANTIA[pais]}</p>
          )}
          {!explicacionEsAdvertencia && <p>{derecho.explicacionSimple}</p>}
          {normas.length > 0 && (
            <ul className="flex flex-col gap-2">
              {normas.map(n => <FichaNorma key={n.id} norma={n} />)}
            </ul>
          )}
        </>
      )}

      {derecho.origen === 'reglas' && <p className="text-[15px] text-tinta-suave">Análisis con reglas fijas</p>}

      {derecho.advertencias.length > 0 && (
        <ul className="aviso-ambar flex flex-col gap-1.5">
          {derecho.advertencias.map(a => <li key={a}>{a}</li>)}
        </ul>
      )}
    </section>
  );
}
