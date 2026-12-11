// Aerolíneas con canal de reclamos conocido (la «lista de canales» del vuelo). Hoy solo la de demostración:
// una aerolínea real entra aquí junto con su canal verificado, nunca por haberse leído en una foto.
import { esAeroDemo } from './aeroDemo';

export type AerolineaConocida = { nombre: string; /** Prefijo IATA de sus números de vuelo. */ codigo: string };

const AEROLINEAS: readonly (AerolineaConocida & { es: (texto: string) => boolean })[] = [
  { nombre: 'Aero Demo', codigo: 'AD', es: esAeroDemo },
];

export function aerolineaConocida(texto: string | null | undefined): AerolineaConocida | null {
  const limpio = texto?.trim();
  if (!limpio) return null;
  const a = AEROLINEAS.find(x => x.es(limpio));
  return a ? { nombre: a.nombre, codigo: a.codigo } : null;
}
