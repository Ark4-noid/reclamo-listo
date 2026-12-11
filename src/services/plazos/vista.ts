// Lo que ve la persona de sus plazos guardados (R8). Se arma campo por campo desde el agregado:
// nunca lleva el correo (quien tenga el enlace no debe verlo), ni foto, relato o carta.
import type { AgregadoPlazos, Moneda, Pais, Plazo, PlazoId } from '@/contracts';
import { hoyEn } from '@/lib/fechas';
import { desdeAvisos } from './agregado';
import { avisosDePlazos } from './avisos';
import { plazosAlDia } from './vigencia';

export type VistaPlazos = {
  id: string;
  pais: Pais;
  tienda: string | null;
  producto: string | null;
  monto: number | null;
  moneda: Moneda | null;
  fechaCompra: string;
  fechaEntrega: string | null;
  plazos: Plazo[];
  /** Hay un correo guardado para avisar (sin decir cuál). */
  conCorreo: boolean;
  /** Avisos programados que aún no salen. */
  avisos: { plazoId: PlazoId; programadoPara: string; demo: boolean }[];
  /** R9: sin CRON_SECRET los avisos no salen; la pantalla lo dice. */
  avisosActivos: boolean;
  /** false: el caso ya venció y solo quedan los plazos (R8). */
  casoVigente: boolean;
  venceEn: string;
};

export function vistaDeAgregado(
  a: AgregadoPlazos,
  o: { ahora: Date; casoVigente: boolean; avisosActivos: boolean; segundosDemo?: number },
): VistaPlazos {
  const hoy = hoyEn(a.pais, o.ahora);
  const avisos = avisosDePlazos(a, { urlBase: '', segundosDemo: o.segundosDemo, desde: desdeAvisos(a) })
    .filter(x => a.avisos[x.clave]?.estado !== 'hecho')
    .map(x => ({ plazoId: x.plazoId, programadoPara: x.programadoPara.toISOString(), demo: x.tipoAviso === 'demo' }));
  return {
    id: a.id,
    pais: a.pais,
    tienda: a.tienda,
    producto: a.producto,
    monto: a.monto,
    moneda: a.moneda,
    fechaCompra: a.fechaCompra,
    fechaEntrega: a.fechaEntrega,
    plazos: plazosAlDia(a.plazos, hoy),
    conCorreo: a.correo !== null,
    avisos,
    avisosActivos: o.avisosActivos,
    casoVigente: o.casoVigente,
    venceEn: a.venceEn,
  };
}
