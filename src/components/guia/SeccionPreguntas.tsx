import { SeccionGuia } from './SeccionGuia';

const PREGUNTAS: readonly { pregunta: string; respuesta: string }[] = [
  { pregunta: '¿Necesito crear una cuenta?', respuesta: 'No. No hay cuentas ni contraseñas. Tus casos se guardan en este navegador y cada uno tiene su enlace.' },
  { pregunta: '¿La empresa recibe mi carta?', respuesta: 'En esta versión, no. Es una demostración: el correo se envía a un buzón de prueba. La carta y el PDF son tuyos y puedes descargarlos.' },
  { pregunta: '¿Ustedes presentan mi queja ante Profeco o la Condusef?', respuesta: 'No. Nosotros la preparamos: te dejamos el texto, qué adjuntar y los pasos. La presentas tú.' },
  { pregunta: '¿Esto es asesoría legal?', respuesta: 'No. Te mostramos la norma que aplica, con su fuente, y los pasos. La decisión es tuya, y cada caso es distinto.' },
  { pregunta: '¿Puedo cambiar la carta?', respuesta: 'Sí. Antes de aprobar puedes editar el texto. Después de enviarla ya no cambia.' },
  { pregunta: '¿Qué pasa si la app no reconoce mi foto?', respuesta: 'Toca «No es eso» para decirle qué documento es, o «Cambiar foto» para subir otra más clara. Acepta imágenes JPEG, PNG y WebP.' },
  { pregunta: '¿Cuánto tarda?', respuesta: 'El equipo tarda alrededor de un minuto en dejar la carta lista. Puedes recargar la página mientras trabaja: no se corta ni se duplica.' },
  { pregunta: '¿Funciona fuera de México?', respuesta: 'Por ahora no. Solo atendemos compras hechas en México.' },
  { pregunta: '¿Hay modo oscuro? ¿Puedo quitar los sonidos?', respuesta: 'El modo oscuro sigue al de tu sistema. Los sonidos se silencian con el botón de sonido que está en el encabezado del caso.' },
];

export function SeccionPreguntas() {
  return (
    <SeccionGuia id="preguntas">
      <div className="grid max-w-[68ch] border-b border-line">
        {PREGUNTAS.map(({ pregunta, respuesta }) => (
          <details key={pregunta} className="group border-t border-line">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 font-bold [&::-webkit-details-marker]:hidden">
              {pregunta}
              <span aria-hidden className="text-muted transition-transform group-open:rotate-45 motion-reduce:transition-none">
                +
              </span>
            </summary>
            <p className="pb-4 text-muted">{respuesta}</p>
          </details>
        ))}
      </div>
    </SeccionGuia>
  );
}
