import { SeccionGuia } from './SeccionGuia';

const PANELES: readonly { nombre: string; texto: string }[] = [
  {
    nombre: 'Mis reclamos',
    texto: 'Pegas el enlace de un caso y el panel sigue su estado. Solo lee un resumen público del caso; no guarda datos personales ni lleva claves.',
  },
  {
    nombre: 'Plazos del consumidor',
    texto: 'Calcula plazos de garantía y de arrepentimiento dentro del panel, sin conexión. Otros agentes de Deska pueden pedirle ese cálculo o un borrador de reclamo.',
  },
];

export function SeccionDeska() {
  return (
    <SeccionGuia id="deska">
      <p>
        Si usas la app de escritorio Deska, Reclamo Listo trae dos paneles. Se cargan desde Deska con los archivos de la
        carpeta <code className="font-mono text-[0.9375rem]">deska-panel</code> del repositorio.
      </p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {PANELES.map(({ nombre, texto }) => (
          <li key={nombre} className="rl-card grid content-start gap-1.5 p-4">
            <h3 className="text-2xl">{nombre}</h3>
            <p className="text-muted">{texto}</p>
          </li>
        ))}
      </ul>
    </SeccionGuia>
  );
}
