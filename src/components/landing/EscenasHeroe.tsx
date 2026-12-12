import type { AgenteId } from '@/contracts';
import { Personaje } from '../marca/Personaje';
import { PapelEscena, type Papel } from './PapelEscena';
import css from './landing.module.css';

/** Cuatro viñetas, una por esquina del héroe: un papel y quienes lo trabajan. Escucha ya se asoma en la tarjeta. */
const ESCENAS: readonly { papel: Papel; agentes: readonly AgenteId[] }[] = [
  { papel: 'ticket', agentes: ['lector', 'coordinador'] },
  { papel: 'pase', agentes: ['detective'] },
  { papel: 'sobre', agentes: ['redactor'] },
  { papel: 'estado', agentes: ['derechos', 'revisor'] },
];

/**
 * Escenas ilustradas del héroe: el equipo con los papeles que recibe. En escritorio enmarcan las esquinas de la
 * primera pantalla; en celular van en una fila bajo la entrada. Son decorativas y no reciben el puntero.
 */
export function EscenasHeroe() {
  return (
    <div aria-hidden className={css.escenas}>
      {ESCENAS.map(({ papel, agentes }) => (
        <div key={papel} className={css.escena} data-escena={papel}>
          <PapelEscena papel={papel} />
          {agentes.map(agente => (
            <Personaje key={agente} agente={agente} tam={96} />
          ))}
        </div>
      ))}
    </div>
  );
}
