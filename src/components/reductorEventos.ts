// Reparto de los eventos de la corrida en el tablero del equipo (docs/spec/05-ui.md, sección 3.1).
// Código puro: no depende de React ni del navegador.
import type { AgenteId, CodigoError, EventoCaso, Herramienta } from '@/contracts';

export type AgenteConTarjeta = Exclude<AgenteId, 'coordinador'>;
export type EtapaId = 'entender' | 'investigar' | 'escribir';

/** Las tres etapas y la pareja de cada una, en el orden en que trabajan. */
export const ETAPAS: readonly { id: EtapaId; agentes: readonly [AgenteConTarjeta, AgenteConTarjeta] }[] = [
  { id: 'entender', agentes: ['lector', 'escucha'] },
  { id: 'investigar', agentes: ['derechos', 'detective'] },
  { id: 'escribir', agentes: ['redactor', 'revisor'] },
];

export type EstadoTarjeta = 'espera' | 'trabajando' | 'listo' | 'problema';
export type EstadoEtapa = 'pendiente' | 'activa' | 'cerrada';

export type PasoTarjeta = { seq: number; texto: string; herramienta: Herramienta | null; enlace: string | null };
export type DatoResultado = { etiqueta: string; valor: string };

export type Tarjeta = {
  agente: AgenteConTarjeta;
  estado: EstadoTarjeta;
  /** Texto del `agente.inicio`: lo que está haciendo. */
  actividad: string | null;
  /** Los `agente.paso` reales, en orden. */
  pasos: PasoTarjeta[];
  resultado: { texto: string; datos: DatoResultado[] } | null;
  /** Texto del último `agente.error`. Con `estado !== 'problema'` es un respaldo: el flujo siguió. */
  aviso: string | null;
};

export type Traspaso = { seq: number; de: AgenteId; para: AgenteId; texto: string; devuelta: boolean };

export type Tablero = {
  runId: string | null;
  ultimoSeq: number;
  tarjetas: Record<AgenteConTarjeta, Tarjeta>;
  traspasos: Traspaso[];
  /** Llegó `caso.listo` o `caso.error`: no hay más eventos de esta corrida. */
  terminado: boolean;
  error: { codigo: CodigoError; texto: string } | null;
};

const AGENTES_CON_TARJETA: readonly AgenteConTarjeta[] = ETAPAS.flatMap(e => e.agentes);

function tarjetaVacia(agente: AgenteConTarjeta): Tarjeta {
  return { agente, estado: 'espera', actividad: null, pasos: [], resultado: null, aviso: null };
}

export function tableroInicial(runId: string | null = null): Tablero {
  return {
    runId,
    ultimoSeq: 0,
    tarjetas: Object.fromEntries(AGENTES_CON_TARJETA.map(a => [a, tarjetaVacia(a)])) as Record<AgenteConTarjeta, Tarjeta>,
    traspasos: [],
    terminado: false,
    error: null,
  };
}

function tieneTarjeta(agente: AgenteId): agente is AgenteConTarjeta {
  return agente !== 'coordinador';
}

function conTarjeta(t: Tablero, agente: AgenteId, cambio: (tarjeta: Tarjeta) => Tarjeta): Tablero {
  // El coordinador no tiene tarjeta: sus traspasos se ven en el historial.
  if (!tieneTarjeta(agente)) return t;
  return { ...t, tarjetas: { ...t.tarjetas, [agente]: cambio(t.tarjetas[agente]) } };
}

function cambiarTodas(t: Tablero, cambio: (tarjeta: Tarjeta) => Tarjeta): Tablero {
  const tarjetas = { ...t.tarjetas };
  for (const agente of AGENTES_CON_TARJETA) tarjetas[agente] = cambio(tarjetas[agente]);
  return { ...t, tarjetas };
}

/**
 * Aplica un evento. Ignora, sin romper, los repetidos (seq ya visto), los de otra corrida
 * (otro `runId`) y cualquiera que llegue después del cierre.
 */
export function aplicarEvento(tablero: Tablero, evento: EventoCaso): Tablero {
  if (tablero.runId !== null && evento.runId !== tablero.runId) return tablero;
  if (evento.seq <= tablero.ultimoSeq || tablero.terminado) return tablero;

  const t: Tablero = { ...tablero, runId: evento.runId, ultimoSeq: evento.seq };

  switch (evento.tipo) {
    case 'caso.estado':
    case 'entrada.clasificada':
      return t;

    case 'agente.inicio':
      return conTarjeta(t, evento.agente, c => ({ ...c, estado: 'trabajando', actividad: evento.texto }));

    case 'agente.paso':
      return conTarjeta(t, evento.agente, c => ({
        ...c,
        // Un paso después del resultado (el Redactor corrigiendo) lo pone a trabajar otra vez.
        estado: c.estado === 'problema' ? 'problema' : 'trabajando',
        pasos: [...c.pasos, { seq: evento.seq, texto: evento.texto, herramienta: evento.herramienta, enlace: evento.enlace }],
      }));

    case 'agente.resultado':
      return conTarjeta(t, evento.agente, c => ({
        ...c,
        estado: 'listo',
        resultado: { texto: evento.texto, datos: evento.datos },
      }));

    case 'agente.mensaje': {
      const devuelta = evento.de === 'revisor' && evento.para === 'redactor';
      const conTraspaso: Tablero = {
        ...t,
        traspasos: [...t.traspasos, { seq: evento.seq, de: evento.de, para: evento.para, texto: evento.texto, devuelta }],
      };
      // Carta devuelta: el Redactor vuelve a trabajar.
      return devuelta ? conTarjeta(conTraspaso, 'redactor', c => ({ ...c, estado: 'trabajando' })) : conTraspaso;
    }

    case 'agente.error':
      return conTarjeta(t, evento.agente, c => ({
        ...c,
        aviso: evento.texto,
        estado: evento.seRecupera ? (c.estado === 'espera' ? 'trabajando' : c.estado) : 'problema',
      }));

    case 'caso.listo':
    case 'caso.plazos_guardados':
      // Todo en verde: quien seguía trabajando terminó.
      return cambiarTodas({ ...t, terminado: true }, c => (c.estado === 'trabajando' ? { ...c, estado: 'listo' } : c));

    case 'caso.error': {
      const cerrado: Tablero = { ...t, terminado: true, error: { codigo: evento.codigo, texto: evento.texto } };
      // Si ningún agente avisó de su falla, quienes seguían trabajando son los que no terminaron.
      const alguienAviso = AGENTES_CON_TARJETA.some(a => cerrado.tarjetas[a].estado === 'problema');
      return cambiarTodas(cerrado, c => (c.estado === 'trabajando' ? { ...c, estado: alguienAviso ? 'espera' : 'problema' } : c));
    }
  }
}

/** Tablero de una lista de eventos. Con `runId`, solo cuenta los de esa corrida. */
export function reducirEventos(eventos: readonly EventoCaso[], runId: string | null = null): Tablero {
  return eventos.reduce(aplicarEvento, tableroInicial(runId));
}

function empezo(t: Tablero, etapa: (typeof ETAPAS)[number]): boolean {
  return etapa.agentes.some(a => t.tarjetas[a].estado !== 'espera');
}

/** Pendiente (en gris), activa (tarjetas abiertas) o cerrada (una línea por agente). */
export function estadoEtapa(t: Tablero, id: EtapaId): EstadoEtapa {
  const indice = ETAPAS.findIndex(e => e.id === id);
  const etapa = ETAPAS[indice];
  if (!etapa) return 'pendiente';
  const siguienteEmpezo = ETAPAS.slice(indice + 1).some(e => empezo(t, e));
  if (!empezo(t, etapa)) return siguienteEmpezo ? 'cerrada' : 'pendiente';
  const todosTerminaron = etapa.agentes.every(a => t.tarjetas[a].estado === 'listo' || t.tarjetas[a].estado === 'problema');
  return todosTerminaron || siguienteEmpezo || t.terminado ? 'cerrada' : 'activa';
}

/** La pareja de la etapa está trabajando a la vez. */
export function parejaALaVez(t: Tablero, id: EtapaId): boolean {
  const etapa = ETAPAS.find(e => e.id === id);
  return etapa !== undefined && etapa.agentes.every(a => t.tarjetas[a].estado === 'trabajando');
}

/** Resumen de una línea para la etapa cerrada: «Coppel · 21 nov 2026 · $8,999.00 MXN». */
export function resumenTarjeta(tarjeta: Tarjeta): string {
  if (tarjeta.resultado) {
    const valores = tarjeta.resultado.datos.map(d => d.valor).filter(v => v.trim() !== '');
    return valores.length > 0 ? valores.join(' · ') : tarjeta.resultado.texto;
  }
  return tarjeta.aviso ?? '';
}
