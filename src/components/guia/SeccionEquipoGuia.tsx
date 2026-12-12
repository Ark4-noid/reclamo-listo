import type { AgenteId } from '@/contracts';
import { Personaje } from '../marca/Personaje';
import { AGENTES } from '../textos';
import { DiagramaEquipo } from './DiagramaEquipo';
import { SeccionGuia } from './SeccionGuia';

// En el orden en que trabajan.
const ROLES: readonly { agente: AgenteId; rol: string }[] = [
  { agente: 'escucha', rol: 'Ordena lo que contaste: qué pasó, cuándo y qué pides. Si mandaste una nota de voz, la pasa a texto.' },
  { agente: 'lector', rol: 'Lee tu foto: tienda, fecha, producto y monto. También lee pases de abordar y estados de cuenta.' },
  { agente: 'coordinador', rol: 'Cruza la foto con tu relato y reparte el trabajo. En tienda, fecha y monto manda la foto; en el problema y lo que pides, tu relato.' },
  { agente: 'derechos', rol: 'Elige las normas que aplican, de una base legal revisada contra el texto oficial, y calcula si sigues en plazo.' },
  { agente: 'detective', rol: 'Busca el canal oficial de reclamos de la empresa y lo comprueba abriendo la página.' },
  { agente: 'redactor', rol: 'Escribe qué falló y qué pides. Los datos de la compra y las citas de la ley no los inventa: se arman aparte.' },
  { agente: 'revisor', rol: 'Compara montos, fechas y citas con tu foto y con la ley, y cuida el tono. Aprueba la carta o la devuelve una vez.' },
];

export function SeccionEquipoGuia() {
  return (
    <SeccionGuia id="equipo">
      <p>
        Son siete agentes, y cada uno hace una sola cosa. Mientras trabajan ves en pantalla qué lee cada uno, qué ley
        consulta y qué se pasan entre ellos. Toma alrededor de un minuto.
      </p>
      <div className="grid gap-8 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] md:items-start">
        <DiagramaEquipo />
        <ul className="grid gap-3">
          {ROLES.map(({ agente, rol }) => (
            <li key={agente} className="grid grid-cols-[52px_minmax(0,1fr)] items-start gap-3">
              <span className="grid size-[52px] place-items-center rounded-[14px]" style={{ background: `var(--ui-ag-${agente}-bg)` }}>
                <Personaje agente={agente} tam={42} />
              </span>
              <p>
                <b className="font-extrabold">{AGENTES[agente].nombre}.</b> {rol}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <p>
        <b>Mensajero.</b> No tiene personaje porque no decide nada: cuando tú apruebas, prepara el PDF, envía un solo correo
        y deja programado el recordatorio.
      </p>
      <p>
        Si un agente falla o se tarda, entra un respaldo más simple, pasa por las mismas revisiones y la pantalla te lo
        dice.
      </p>
    </SeccionGuia>
  );
}
