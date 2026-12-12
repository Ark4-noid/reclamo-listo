import { EnlaceBoton } from '../ui/EnlaceBoton';
import { ListaGuia } from './ListaGuia';
import { SeccionGuia } from './SeccionGuia';

const FORMAS: readonly { titulo: string; texto: string }[] = [
  {
    titulo: 'Con una foto',
    texto:
      'Toca «Subir una foto» (en celular, «Tomar o subir una foto») y elige la imagen: JPEG, PNG o WebP. En computadora también puedes arrastrarla o pegarla. Se sube en cuanto la eliges, para leerla mientras cuentas qué pasó.',
  },
  {
    titulo: 'Por escrito',
    texto: 'Toca «Escribirlo» y cuenta con tus palabras qué pasó, cuándo y qué quieres que haga la empresa. Unas líneas bastan.',
  },
  {
    titulo: 'Con tu voz',
    texto:
      'Toca «Hablarlo» y graba una nota. Puedes escucharla, volver a grabarla o borrarla. La pasamos a texto y el audio se borra.',
  },
];

export function SeccionEmpezar() {
  return (
    <SeccionGuia id="empezar">
      <p>
        Todo empieza en la misma pantalla, que te pregunta «¿Qué te pasó hoy?». Lo normal es combinar una foto con un relato
        corto, escrito o hablado.
      </p>
      <ul className="grid gap-3 sm:grid-cols-3">
        {FORMAS.map(({ titulo, texto }) => (
          <li key={titulo} className="rl-card grid content-start gap-1.5 p-4">
            <h3 className="text-2xl">{titulo}</h3>
            <p className="text-muted">{texto}</p>
          </li>
        ))}
      </ul>
      <p>Después de subir la foto:</p>
      <ListaGuia
        items={[
          'La app te dice qué documento reconoció. Si se equivocó, toca «No es eso» y elige tú; con «Cambiar foto» subes otra.',
          'Cuando ya hay foto y relato, el caso arranca solo a los pocos segundos. Mientras corre la cuenta puedes tocar «Deshacer».',
          'No pedimos tu nombre ni tu correo al principio: te los pedimos cuando la carta está lista, para firmarla.',
        ]}
      />
      <div>
        <EnlaceBoton href="/app" className="max-sm:w-full">
          Abrir la app
        </EnlaceBoton>
      </div>
    </SeccionGuia>
  );
}
