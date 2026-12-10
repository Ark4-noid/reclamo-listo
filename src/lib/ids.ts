import { nanoid } from 'nanoid';

/** Id del caso: 21 caracteres. Es la única credencial: quien tiene el enlace ve el caso. */
export function nuevoCasoId(): string {
  return nanoid(21);
}

/** Id de una corrida del orquestador. */
export function nuevoRunId(): string {
  return `run_${nanoid(12)}`;
}
