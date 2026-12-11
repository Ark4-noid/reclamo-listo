// «Redactor» de «Cancela a tiempo»: una plantilla, no un modelo. Rótulo en pantalla: «Solicitud estándar».
// Código puro. Fuente: docs/spec/suscripciones/02-agentes-y-contratos.md, sección 4.
import { PARRAFO_SOLICITUD, type DatosSuscripcion, type Fecha, type Persona, type SolicitudCancelacion } from '@/contracts';
import { fechaLarga, monto } from '@/lib/fechas';

/**
 * Arma la solicitud con los datos ya saneados por el cruce. No dice «próximo» ni «antes de» (sirve aunque
 * el cobro ya haya pasado) y no afirma con qué correo está registrada la cuenta: solo dice a dónde responder.
 */
export function solicitudDePlantilla(datos: DatosSuscripcion, persona: Persona | null, hoy: Fecha): SolicitudCancelacion {
  const plan = datos.plan ? `, plan ${datos.plan}` : '';
  const importe = datos.monto !== null ? ` de ${monto(datos.monto, 'MXN')}` : '';
  return {
    asunto: `Solicitud de cancelación de mi suscripción a ${datos.servicio}`,
    destinatario: `Atención a clientes de ${datos.servicio}`,
    bloqueDatos: `Tengo una suscripción a ${datos.servicio}${plan}. Su cobro automático${importe} tiene fecha ${fechaLarga(datos.fechaCobro)}.`,
    parrafoSolicitud: PARRAFO_SOLICITUD,
    correoContacto: persona?.correo ?? null,
    fecha: hoy,
    origen: 'plantilla',
  };
}
