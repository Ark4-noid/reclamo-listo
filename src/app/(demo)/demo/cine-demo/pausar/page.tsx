import type { Metadata } from 'next';

export const dynamic = 'force-static';
export const metadata: Metadata = { title: 'Cine Demo · Pausar membresía' };

export default function PausarCineDemo() {
  return (
    <main className="flex flex-col gap-4">
      <p className="text-lg font-bold">Cine Demo</p>
      <h1 className="text-2xl font-bold leading-tight">Aquí pausarías tu membresía</h1>
    </main>
  );
}
