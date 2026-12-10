import type { Caso } from '@/contracts';
import { TextoEscalamiento } from './TextoEscalamiento';
import { ORGANISMO } from './textos';

type Props = { caso: Caso };

export function PantallaEscalado({ caso }: Props) {
  const { escalamiento, hechos } = caso;
  if (!escalamiento || !hechos) return null;

  return (
    <div className="flex animate-aparecer flex-col gap-4">
      <h1 className="text-2xl font-bold leading-tight">
        Sigamos: tu reclamo {ORGANISMO[escalamiento.organismo].ante} está listo
      </h1>
      <TextoEscalamiento casoId={caso.id} escalamiento={escalamiento} tienda={hechos.tienda} />
    </div>
  );
}
