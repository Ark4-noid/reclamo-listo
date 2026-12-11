import type { Metadata } from 'next';

export const dynamic = 'force-static';
export const metadata: Metadata = { title: 'Cine Demo · Cancelar membresía' };

export default function CancelarCineDemo() {
  return (
    <main className="flex flex-col gap-4">
      <p className="text-lg font-bold">Cine Demo</p>
      <h1 className="text-2xl font-bold leading-tight">Aquí cancelarías tu membresía</h1>
    </main>
  );
}
