import { List } from 'lucide-react';
import { Personaje } from '../marca/Personaje';
import { EnlaceBoton } from '../ui/EnlaceBoton';

/** Arriba de `/app`: un saludo corto y el acceso a «Mis casos». No es un título: el de la pantalla lo pone la entrada. */
export function SaludoApp() {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line pb-4 lg:mb-8">
      <p className="flex min-w-0 items-center gap-3 text-lg">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2">
          <Personaje agente="coordinador" tam={34} />
        </span>
        <span className="min-w-0">
          <b className="font-extrabold">Hola.</b> Tu equipo está listo para tu caso.
        </span>
      </p>
      <EnlaceBoton href="/mis-casos" variante="secundario" pequeno className="max-sm:w-full">
        <List aria-hidden />
        Ver mis casos
      </EnlaceBoton>
    </div>
  );
}
