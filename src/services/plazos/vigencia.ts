// Un plazo guardado se calculó un día; se muestra otro. Esto pone al día su estado, sus días
// restantes y su texto con las mismas reglas del núcleo (calcular.ts, R10): solo un plazo
// confirmado y contado en días corridos puede declararse vencido; una estimación «pudo terminar».
import type { EstadoPlazo, Fecha, Plazo, PlazoId } from '@/contracts';
import { diasEntre, fechaLarga } from '@/lib/fechas';
import { TEXTO_YA_PASO } from './calcular';

const DIAS_POR_VENCER: Readonly<Record<PlazoId, number>> = {
  retracto: 3, reclamo_directo: 15, garantia_legal: 15, garantia_ofrecida: 15,
};

export function plazoAlDia(p: Plazo, hoy: Fecha): Plazo {
  if (p.vence === null || p.estado === 'no_aplica' || p.estado === 'falta_dato') return p;
  const diasRestantes = diasEntre(hoy, p.vence);
  const esEstimacion = p.certeza !== 'confirmada' || p.diasHabilesSinFeriados;
  let estado: EstadoPlazo;
  if (diasRestantes < 0) estado = esEstimacion ? 'pudo_terminar' : 'vencido';
  else if (diasRestantes <= DIAS_POR_VENCER[p.id]) estado = 'por_vencer';
  else estado = 'vigente';

  const fecha = fechaLarga(p.vence);
  let textoFecha: string;
  if (estado === 'vencido') textoFecha = TEXTO_YA_PASO;
  else if (estado === 'pudo_terminar') textoFecha = `Según nuestra estimación, este plazo pudo terminar el ${fecha}.`;
  else if (p.certeza === 'minimo_legal') textoFecha = `Al menos hasta el ${fecha}`;
  else if (esEstimacion) textoFecha = `Hasta el ${fecha} (estimación)`;
  else textoFecha = `Hasta el ${fecha}`;

  return { ...p, diasRestantes, estado, textoFecha, accionDisponible: estado !== 'vencido' };
}

export function plazosAlDia(plazos: readonly Plazo[], hoy: Fecha): Plazo[] {
  return plazos.map(p => plazoAlDia(p, hoy));
}
