// Adaptador del tablero para «Cancela a tiempo» (docs/spec/suscripciones/01-flujo-y-pantallas.md, sección 4.1).
// Usa `reducirEventos` de reclamos sin tocarlo y reparte sus tarjetas en tres etapas propias.
// Código puro: sin React.
import type { EventoCaso } from '@/contracts';
import { reducirEventos, type DatoResultado, type EstadoEtapa, type Tablero, type Tarjeta } from '../reductorEventos';

export type AgenteSuscripcion = 'lector' | 'detective' | 'redactor' | 'revisor';
export type EtapaSuscripcionId = 'leer' | 'buscar' | 'escribir';

export const ETAPAS_SUSCRIPCION: readonly { id: EtapaSuscripcionId; nombre: string; agentes: readonly AgenteSuscripcion[] }[] = [
  { id: 'leer', nombre: 'Leer', agentes: ['lector'] },
  { id: 'buscar', nombre: 'Buscar', agentes: ['detective'] },
  { id: 'escribir', nombre: 'Escribir', agentes: ['redactor', 'revisor'] },
];

export const AGENTES_SUSCRIPCION: readonly AgenteSuscripcion[] = ETAPAS_SUSCRIPCION.flatMap(e => e.agentes);

export const OFICIO_SUSCRIPCION: Readonly<Record<AgenteSuscripcion, string>> = {
  lector: 'Lee tu correo de bienvenida',
  detective: 'Encuentra dónde se cancela',
  redactor: 'Arma tu solicitud',
  revisor: 'Comprueba los datos',
};

/** Etiqueta con que el orquestador marca el rótulo de una tarjeta («Servicio de demostración», «Por reglas»…). */
export const ETIQUETA_ROTULO = 'Rótulo';

export type EtapaSuscripcion = {
  id: EtapaSuscripcionId;
  nombre: string;
  estado: EstadoEtapa;
  tarjetas: Tarjeta[];
};

export type TableroSuscripcion = { etapas: EtapaSuscripcion[]; tablero: Tablero };

const empezo = (t: Tablero, agentes: readonly AgenteSuscripcion[]) => agentes.some(a => t.tarjetas[a].estado !== 'espera');

/** Tres etapas con sus tarjetas, a partir de los eventos de la corrida vigente. */
export function tableroSuscripcion(eventos: readonly EventoCaso[], runId: string | null = null): TableroSuscripcion {
  const tablero = reducirEventos(eventos, runId);
  const etapas = ETAPAS_SUSCRIPCION.map((etapa, i): EtapaSuscripcion => {
    const siguienteEmpezo = ETAPAS_SUSCRIPCION.slice(i + 1).some(e => empezo(tablero, e.agentes));
    const tarjetas = etapa.agentes.map(a => tablero.tarjetas[a]);
    let estado: EstadoEtapa;
    if (!empezo(tablero, etapa.agentes)) estado = siguienteEmpezo ? 'cerrada' : 'pendiente';
    else {
      const todosTerminaron = tarjetas.every(t => t.estado === 'listo' || t.estado === 'problema');
      estado = todosTerminaron || siguienteEmpezo || tablero.terminado ? 'cerrada' : 'activa';
    }
    return { id: etapa.id, nombre: etapa.nombre, estado, tarjetas };
  });
  return { etapas, tablero };
}

/** Rótulo de la tarjeta, si el resultado lo trae. */
export function rotuloDe(tarjeta: Tarjeta): string | null {
  return tarjeta.resultado?.datos.find(d => d.etiqueta === ETIQUETA_ROTULO)?.valor ?? null;
}

/** Datos del resultado sin el rótulo, que se pinta aparte. */
export function datosDe(tarjeta: Tarjeta): DatoResultado[] {
  return tarjeta.resultado?.datos.filter(d => d.etiqueta !== ETIQUETA_ROTULO) ?? [];
}

/** Una línea para la etapa cerrada: «Cine Demo · Estándar · $149.00 MXN». */
export function resumenDe(tarjeta: Tarjeta): string {
  if (tarjeta.resultado) {
    const valores = datosDe(tarjeta).map(d => d.valor).filter(v => v.trim() !== '');
    return valores.length > 0 ? valores.join(' · ') : tarjeta.resultado.texto;
  }
  return tarjeta.aviso ?? '';
}
