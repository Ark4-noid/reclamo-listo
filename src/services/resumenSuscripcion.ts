// Resumen público de una suscripción (docs/spec/v2/10-cambios-de-revision.md, R6).
// Se arma campo por campo con la lista cerrada de `ResumenSuscripcion` y se valida con su esquema estricto:
// nunca lleva persona, correo, relato, solicitud, aviso, decisión ni tokens.
import { ResumenSuscripcion, type EstadoSuscripcion, type Suscripcion } from '@/contracts';
import { fechaSinAnio, monto } from '@/lib/fechas';

const TEXTO: Record<Exclude<EstadoSuscripcion, 'vigilando'>, string> = {
  recibido: 'Recibida. Falta leerla',
  procesando: 'Leyendo tu suscripción',
  preparada: 'Lista. Falta tu correo para avisarte',
  toca_decidir: 'Te toca decidir: ¿cancelas o la mantienes?',
  solicitud_enviada: 'Solicitud de cancelación enviada',
  mantenida: 'La mantuviste',
  error: 'No pudimos leerla. Vuelve a intentarlo',
};

export function textoEstadoSuscripcion(s: Pick<Suscripcion, 'estado' | 'datos'>): string {
  if (s.estado !== 'vigilando') return TEXTO[s.estado];
  const fecha = s.datos?.fechaCobro;
  return fecha ? `Vigilando. Te cobran el ${fechaSinAnio(fecha)}` : 'Vigilando';
}

export function resumenDeSuscripcion(s: Suscripcion): ResumenSuscripcion {
  const importe = s.datos?.monto ?? null;
  return ResumenSuscripcion.parse({
    id: s.id,
    tipo: 'suscripcion',
    estado: s.estado,
    estadoTexto: textoEstadoSuscripcion(s),
    servicio: s.datos?.servicio ?? s.lectura?.servicio?.slice(0, 120) ?? null,
    fechaCobro: s.datos?.fechaCobro ?? null,
    montoTexto: importe === null ? null : monto(importe, 'MXN'),
    actualizadoEn: s.actualizadoEn,
  });
}
