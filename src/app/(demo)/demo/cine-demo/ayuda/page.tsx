import type { Metadata } from 'next';
import { PASOS_CANCELAR, TITULO_AYUDA, URL_CANCELAR, URL_PAUSAR } from '../contenido';

// Estática y sin JavaScript de cliente: una descarga simple lee todo su texto.
export const dynamic = 'force-static';
export const metadata: Metadata = { title: TITULO_AYUDA };

export default function AyudaCineDemo() {
  return (
    <main className="flex flex-col gap-4">
      <p className="text-lg font-bold">{TITULO_AYUDA}</p>
      <h1 className="text-2xl font-bold leading-tight">¿Cómo cancelo mi membresía?</h1>
      <p>Puedes cancelar cuando quieras. Tu prueba gratis sigue activa hasta el último día.</p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        {PASOS_CANCELAR.map(paso => <li key={paso}>{paso}</li>)}
      </ol>
      <p className="break-words">
        {'Cancelar membresía: '}
        <a href={URL_CANCELAR} className="rl-enlace min-h-0 break-all">{URL_CANCELAR}</a>
      </p>
      <p className="break-words">
        {'¿Prefieres una pausa? Pausar membresía: '}
        <a href={URL_PAUSAR} className="rl-enlace min-h-0 break-all">{URL_PAUSAR}</a>
      </p>
    </main>
  );
}
