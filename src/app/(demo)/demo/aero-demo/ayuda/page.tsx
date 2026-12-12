import type { Metadata } from 'next';
import {
  CORREO_AERO_DEMO, PASOS_RECLAMO_AERO_DEMO, TITULO_AYUDA_AERO_DEMO,
} from '@/services/vuelos/aeroDemo';

// Estática y sin JavaScript de cliente: una descarga simple lee todo su texto.
export const dynamic = 'force-static';
export const metadata: Metadata = { title: TITULO_AYUDA_AERO_DEMO };

export default function AyudaAeroDemo() {
  return (
    <main className="flex flex-col gap-4">
      <p className="text-lg font-bold">{TITULO_AYUDA_AERO_DEMO}</p>
      <h1 className="text-2xl font-bold leading-tight">¿Tu vuelo se retrasó o se canceló?</h1>
      <p>Si tu vuelo nacional se retrasó o se canceló, puedes presentar tu reclamo por escrito.</p>
      <ol className="flex list-decimal flex-col gap-1.5 pl-6">
        {PASOS_RECLAMO_AERO_DEMO.map(paso => <li key={paso}>{paso}</li>)}
      </ol>
      <p className="break-words">
        {'Canal de reclamos: '}
        <a href={`mailto:${CORREO_AERO_DEMO}`} className="rl-enlace min-h-0 break-all">{CORREO_AERO_DEMO}</a>
      </p>
    </main>
  );
}
