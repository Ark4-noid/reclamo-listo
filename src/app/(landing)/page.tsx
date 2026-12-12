import { PuertaEntrada } from '@/components/entrada/PuertaEntrada';

// Las banderas se leen en cada visita, no al compilar.
export const dynamic = 'force-dynamic';

/** La landing: la entrada como héroe y, debajo, las secciones de la landing. La lógica vive en PuertaEntrada. */
export default function Inicio() {
  return <PuertaEntrada variante="landing" />;
}
