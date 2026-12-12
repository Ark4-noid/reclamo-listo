import { DiagramaFlujo } from './DiagramaFlujo';
import { SeccionGuia } from './SeccionGuia';

export function SeccionQueEs() {
  return (
    <SeccionGuia id="que-es">
      <p>
        Reclamo Listo te ayuda a reclamarle a una empresa en México. Subes una foto y cuentas qué pasó. Un equipo de siete
        agentes lee la foto, calcula tus plazos, busca la ley que te respalda y el canal oficial de la empresa, y escribe y
        revisa la carta. Tú la lees y decides si se envía.
      </p>
      <p>
        No es un chat: cuentas una vez, apruebas una vez y recibes el trámite preparado. No necesitas crear una cuenta ni
        saber de leyes.
      </p>
      <DiagramaFlujo />
      <p className="rounded-[14px] border border-line bg-surface p-4">
        <b>Esta versión es una demostración.</b> Cuando apruebas, el correo sale de verdad, pero llega a un buzón de prueba
        y no a la empresa. Todo lo demás (la lectura de la foto, la ley, los plazos, la carta y el PDF) funciona tal como lo
        describe esta guía.
      </p>
    </SeccionGuia>
  );
}
