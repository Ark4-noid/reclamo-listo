import { Caso, type Fecha, type ProblemaCarta } from '@/contracts';
import { obtenerModuloTipo } from '@/services/tipos';
import { validarCartaDeCaso as validarDefecto } from '@/services/tipos/defecto/validadores';
export { MAX_PALABRAS, articulosMencionados, fechasPermitidas, mayusculasExentas, revisarTextoLibre, validarCarta } from '@/services/tipos/defecto/validadores';

export function validarCartaDeCaso(caso: Pick<Caso, 'carta' | 'hechos' | 'derecho'> & Partial<Caso>, hoy: Fecha): ProblemaCarta[] {
  if (!caso.tipo) return validarDefecto(caso, hoy);
  return obtenerModuloTipo(caso.tipo).validarCarta(Caso.parse(caso), hoy);
}
