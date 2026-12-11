// Aerolíneas con canal de reclamos conocido (la «lista de canales» del vuelo). Hoy solo la de demostración:
// una aerolínea real entra aquí junto con su canal verificado, nunca por haberse leído en una foto.

export type AerolineaConocida = { nombre: string; /** Prefijo IATA de sus números de vuelo. */ codigo: string };

/** Nombre normalizado (minúsculas, sin acentos ni signos) → aerolínea. */
const AEROLINEAS: readonly (AerolineaConocida & { claves: readonly string[] })[] = [
  { nombre: 'Aero Demo', codigo: 'AD', claves: ['aero demo', 'aerodemo'] },
];

// Sufijos societarios y genéricos que la lectura real puede agregar: «S.A. de C.V.», «Airlines», «Aerolínea».
const SUFIJOS = /\b(?:s a b de c v|s a de c v|s de r l de c v|s a|sa de cv|sa|inc|ltd|llc|airlines?|airways|aerolineas?|linea aerea)\b/g;

export function normalAerolinea(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').replace(SUFIJOS, ' ').replace(/\s+/g, ' ').trim();
}

/** «AERO DEMO», «Aero Demo S.A. de C.V.», «Aerolínea Aero-Demo» → Aero Demo. Nada fuera de la lista. */
export function aerolineaConocida(texto: string | null | undefined): AerolineaConocida | null {
  if (!texto?.trim()) return null;
  const n = normalAerolinea(texto);
  const a = AEROLINEAS.find(x => x.claves.includes(n));
  return a ? { nombre: a.nombre, codigo: a.codigo } : null;
}

/** La aerolínea de la lista mencionada dentro de un texto más largo (un resumen), como palabras completas. */
export function aerolineaEnTexto(texto: string | null | undefined): AerolineaConocida | null {
  if (!texto?.trim()) return null;
  const n = ` ${normalAerolinea(texto)} `;
  const a = AEROLINEAS.find(x => x.claves.some(c => n.includes(` ${c} `)));
  return a ? { nombre: a.nombre, codigo: a.codigo } : null;
}
