import { AGENTES } from '../textos';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import { TableroDemo } from './TableroDemo';
import { MENSAJERO } from './textosLanding';
import css from './landing.module.css';

// Orden del trabajo: Coordinador → Entender → Investigar → Escribir → Mensajero.
const PAPELES = [
  AGENTES.coordinador, AGENTES.lector, AGENTES.escucha, AGENTES.derechos, AGENTES.detective, AGENTES.redactor, AGENTES.revisor, MENSAJERO,
] as const;

/** S3 · El equipo: el tablero es decorativo; los 8 papeles se leen en una lista. */
export function SeccionEquipo() {
  return (
    <Seccion id="equipo" etiqueta="titulo-equipo" className={css.dosColumnas}>
      <EncabezadoSeccion id="titulo-equipo" titulo="Un equipo de agentes hace el trámite.">
        Mientras trabajan ves quién está en qué: uno lee el ticket, otro busca el artículo que aplica, otro escribe la carta y
        el Revisor compara cada fecha y cada monto antes de que la leas.
      </EncabezadoSeccion>
      <ol className="sr-only">
        {PAPELES.map(p => (
          <li key={p.nombre}>
            {p.nombre}: {p.oficio}.
          </li>
        ))}
      </ol>
      <TableroDemo />
    </Seccion>
  );
}
