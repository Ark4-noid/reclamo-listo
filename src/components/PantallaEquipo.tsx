import type { EventoCaso, Pais } from '@/contracts';
import { TableroEquipo } from './TableroEquipo';

type Props = {
  eventos: readonly EventoCaso[];
  runId: string | null;
  pais: Pais;
  reconectando: boolean;
};

export function PantallaEquipo({ eventos, runId, pais, reconectando }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold leading-tight">Tu equipo está trabajando</h1>
        <p className="text-tinta-suave">Toma cerca de un minuto. Puedes cerrar la página y volver: seguimos trabajando.</p>
      </div>
      {reconectando && <p role="status" className="self-start rounded-full bg-ambar-suave px-3 py-1 text-ambar">Reconectando…</p>}
      <TableroEquipo eventos={eventos} runId={runId} pais={pais} />
    </div>
  );
}
