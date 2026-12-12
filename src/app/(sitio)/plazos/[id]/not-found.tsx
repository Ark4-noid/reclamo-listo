import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';

// 404 de `/plazos/:id`: el agregado no existe, ya venció o la función está apagada. Mismo texto para todos.
export default function PlazosNoEncontrados() {
  return (
    <main className="mx-auto w-full max-w-[640px] px-4 pt-6 pb-10">
      <Tarjeta className="flex flex-col gap-3">
        {/* «Ya no está»: sin cursiva (regla de E.7). */}
        <TituloPantalla>Estos plazos ya vencieron</TituloPantalla>
        <p>Ya no guardamos estos plazos. Si quieres, empieza uno nuevo con la foto de tu ticket.</p>
        <EnlaceBoton href="/">Empezar uno nuevo</EnlaceBoton>
      </Tarjeta>
    </main>
  );
}
