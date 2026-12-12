import type { ConfigEntrada } from '../entrada/motorEntrada';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { PestanasCasos } from './PestanasCasos';
import { Seccion } from './Seccion';
import { pestanas } from './textosLanding';

/** Para qué sirve: solo los caminos que la app atiende hoy, cada uno con su historia de ejemplo y lo que recibes. */
export function SeccionPestanas({ config }: { config: ConfigEntrada }) {
  return (
    <Seccion id="caminos" etiqueta="titulo-caminos">
      <EncabezadoSeccion
        id="titulo-caminos"
        titulo={
          <>
            Si te fallaron, <em>hay reclamo</em>.
          </>
        }
      />
      <PestanasCasos pestanas={pestanas(config)} />
    </Seccion>
  );
}
