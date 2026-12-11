// Forma del registro que leen las pantallas de «Cancela a tiempo», ya con R7
// (docs/spec/v2/10-cambios-de-revision.md): estado `preparada` y `persona` anulable.
//
// El contrato (src/contracts/suscripcion.ts) lo cambia el corte C0. Mientras no llegue, la interfaz
// se escribe contra esta forma ampliada: el `Suscripcion` de hoy y el de C0 caben los dos en ella,
// así que nada se rompe el día que C0 se fusione. Ese día este archivo puede quedar como alias.
import type { EstadoSuscripcion, EventoCaso, Persona, Suscripcion } from '@/contracts';

/** `preparada`: el equipo leyó la captura y dejó lista la solicitud, pero no hay a quién avisar. */
export type EstadoVista = EstadoSuscripcion | 'preparada';

export type SuscripcionVista = Omit<Suscripcion, 'estado' | 'persona'> & {
  estado: EstadoVista;
  persona: Persona | null;
};

export type SuscripcionConEventosVista = {
  suscripcion: SuscripcionVista;
  eventos: EventoCaso[];
  ahora: string;
};

/** Cuerpo de `POST /api/suscripciones/:id/contacto` (R7). */
export type ContactoPeticion = { nombre: string; correo: string };

/**
 * Respuesta de esa ruta. Supuesto hasta que C0 publique el contrato: la misma forma que `decidir`,
 * el registro ya en `vigilando`.
 */
export type ContactoRespuesta = { suscripcion: SuscripcionVista };
