import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';

// 404 de `/plazos/:id`: el agregado no existe, ya venció o la función está apagada. Mismo texto para todos.
export default function PlazosNoEncontrados() {
  return (
    <main className="mx-auto w-full max-w-[640px] px-4 pt-6 pb-10">
      <Tarjeta className="flex flex-col gap-3">
        <h1 className="font-display text-2xl font-bold">Estos plazos ya vencieron</h1>
        <p>Ya no guardamos estos plazos. Si quieres, empieza uno nuevo con la foto de tu ticket.</p>
        <EnlaceBoton href="/">Empezar uno nuevo</EnlaceBoton>
      </Tarjeta>
    </main>
  );
}
