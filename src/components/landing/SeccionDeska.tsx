import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import css from './landing.module.css';

/**
 * S8 · Deska: solo el nombre, sin su logo. La aprobación del panel no consta en el repositorio
 * (docs/spec/09-panel-deska.md), así que va la versión prudente: «en revisión en Deska».
 * La llamada usa los argumentos reales de la acción (deska-panel/LEEME.md).
 */
export function SeccionDeska() {
  return (
    <Seccion id="deska" etiqueta="titulo-deska" className={css.dosColumnas}>
      <EncabezadoSeccion id="titulo-deska" titulo="Tus plazos, para cualquier agente.">
        Con el panel «Plazos del consumidor» (en revisión en Deska), un agente de Deska le pregunta a Reclamo Listo hasta cuándo
        puedes reclamar.
      </EncabezadoSeccion>
      <pre aria-hidden className={css.llamadaDeska}>
        {`calcular_plazos({
  "pais": "MX",
  "fechaCompra": "2026-11-21",
  "fechaEntrega": "2026-11-23"
})
→ reclamar hasta 2027-01-23 · LFPC art. 93`}
      </pre>
    </Seccion>
  );
}
