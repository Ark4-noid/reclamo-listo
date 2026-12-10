// Orquestador del paquete 1 (docs/spec/03-agentes.md §4). `procesarCaso` es la función pública
// que usan la ruta `procesar` y `npm run caso`.
import { agentes } from '@/agents';
import type { ProcesarCaso } from '@/contracts';
import { crearOrquestador } from './orquestador';

export { crearOrquestador, type OpcionesOrquestador } from './orquestador';
export { validarCarta, validarCartaDeCaso } from './validadores';

export const procesarCaso: ProcesarCaso = crearOrquestador(agentes);
