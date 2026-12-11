import type { Metadata } from 'next';
import { Ban, Clock, EyeOff, Trash2 } from 'lucide-react';
import { Tarjeta } from '@/components/ui/Tarjeta';

export const metadata: Metadata = { title: 'Privacidad · Reclamo Listo' };

const GUARDAMOS: readonly { que: string; cuanto: string }[] = [
  { que: 'Tu caso: la foto de tu ticket, lo que nos contaste y la carta', cuanto: '14 días' },
  { que: 'Una foto que subiste y no llegó a ser un caso', cuanto: '1 hora' },
  { que: 'La captura de una suscripción («Cancela a tiempo»)', cuanto: '45 días' },
  {
    que: 'Tus plazos de garantía: tienda, producto, fechas y el correo para avisarte. Sin foto, relato ni carta',
    cuanto: 'Hasta 7 días después de que vence el último plazo',
  },
];

const NO_PEDIMOS = [
  'CURP, RFC ni RUT',
  'Tu domicilio',
  'Claves ni contraseñas',
  'Datos de tu banco o de tus tarjetas',
] as const;

export default function Privacidad() {
  return (
    <main className="mx-auto grid w-full max-w-[1120px] gap-8 px-4 pt-6 pb-10 md:px-6 lg:px-8 lg:pt-8">
      <header className="grid max-w-[68ch] gap-3">
        <h1 className="text-3xl font-bold text-balance lg:text-4xl">Privacidad</h1>
        <p className="text-lg text-muted">
          Guardamos lo justo para hacer tu trámite y lo borramos solo. <strong className="text-text">Tu reclamo no se publica.</strong>
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-8">
        <Tarjeta como="section" aria-labelledby="guardamos" className="grid content-start gap-3">
          <h2 id="guardamos" className="flex items-center gap-2.5 text-xl font-bold">
            <Clock aria-hidden className="size-[22px] shrink-0 text-primary" />
            Qué guardamos y por cuánto tiempo
          </h2>
          <dl className="grid">
            {GUARDAMOS.map(({ que, cuanto }) => (
              <div key={que} className="grid gap-0.5 border-t border-line py-3 first:border-t-0 first:pt-0">
                <dt>{que}</dt>
                <dd className="font-bold">{cuanto}</dd>
              </div>
            ))}
          </dl>
          <p className="rl-help">
            Pasado ese tiempo se borra sin que tengas que pedirlo. Cuando está activo el clasificador rápido, un segundo
            servicio de clasificación, TypeSafe, ve la foto solo para decir qué tipo de documento es y no la usa para entrenar
            sus modelos.
          </p>
        </Tarjeta>

        <Tarjeta como="section" aria-labelledby="no-pedimos" className="grid content-start gap-3">
          <h2 id="no-pedimos" className="flex items-center gap-2.5 text-xl font-bold">
            <Ban aria-hidden className="size-[22px] shrink-0 text-primary" />
            Qué no te pedimos
          </h2>
          <ul className="grid gap-2">
            {NO_PEDIMOS.map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-muted" />
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <p className="rl-help">Si tu foto trae tu CURP, RFC, RUT o un número de tarjeta, no lo copiamos a la carta.</p>
        </Tarjeta>

        <Tarjeta como="section" aria-labelledby="quitar" className="grid content-start gap-3">
          <h2 id="quitar" className="flex items-center gap-2.5 text-xl font-bold">
            <Trash2 aria-hidden className="size-[22px] shrink-0 text-primary" />
            Cómo quitar un caso de este dispositivo
          </h2>
          <p className="max-w-[68ch]">
            «Mis casos» se guarda solo en este navegador. En la lista, toca <strong>Quitar</strong> junto al caso. Eso borra la
            fila de este dispositivo; el caso se sigue borrando solo en el plazo de arriba.
          </p>
        </Tarjeta>

        <Tarjeta como="section" aria-labelledby="publica" className="grid content-start gap-3">
          <h2 id="publica" className="flex items-center gap-2.5 text-xl font-bold">
            <EyeOff aria-hidden className="size-[22px] shrink-0 text-primary" />
            Tu reclamo no se publica
          </h2>
          <p className="max-w-[68ch]">
            No hay cuenta ni perfil. Cada caso tiene un enlace largo y difícil de adivinar: solo lo ve quien tiene ese enlace.
            En esta versión de demostración, los correos van a un buzón de prueba, no a las empresas.
          </p>
        </Tarjeta>
      </div>
    </main>
  );
}
