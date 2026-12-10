// Archivo de arranque. Lo implementa el paquete 1 (docs/spec/04-base-legal.md).
import type { CalcularPlazo, NormasDe, Pais, TiendaConocida } from '@/contracts';

export const normasDe: NormasDe = () => {
  throw new Error('normasDe: no implementado (paquete 1)');
};

export const plazo: CalcularPlazo = () => {
  throw new Error('plazo: no implementado (paquete 1)');
};

export function buscarTienda(_nombre: string, _pais: Pais): TiendaConocida | null {
  void _nombre; void _pais;
  throw new Error('buscarTienda: no implementado (paquete 1)');
}
