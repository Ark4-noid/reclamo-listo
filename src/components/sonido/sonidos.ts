// Sonidos del caso: tres momentos y nada más (un agente termina, la carta está lista, el reclamo salió).
// Sintetizados con Web Audio: sin archivos ni dependencias. Cortos (< 250 ms), bajos y en tonos cálidos.
// Nunca suenan sin un gesto previo de la persona (política de reproducción automática) y se pueden silenciar;
// la preferencia queda en localStorage. Sin AudioContext o sin almacenamiento, todo sigue funcionando en silencio.

export type Momento = 'paso' | 'carta' | 'enviado';

export const CLAVE_SONIDO = 'rl.sonido.v1';
/** Como mucho un toque de «paso» cada 600 ms, aunque terminen varios agentes a la vez. */
export const ENTRE_PASOS_MS = 600;
/** Si el audio tarda más que esto en arrancar, el sonido ya llega tarde: se descarta. */
const DEMORA_MAXIMA_MS = 300;
const APAGADO = 'apagado';
const EVENTO = 'rl:sonido';

export type Nota = { frecuencia: number; inicio: number; duracion: number; volumen: number };

/** En segundos y con volumen de 0 a 1. Triángulo con filtro paso bajo: suena redondo, no a pitido. */
export const NOTAS: Readonly<Record<Momento, readonly Nota[]>> = {
  // Un toque suave (Do5).
  paso: [{ frecuencia: 523.25, inicio: 0, duracion: 0.09, volumen: 0.035 }],
  // Dos notas que suben (Sol4 → Do5).
  carta: [
    { frecuencia: 392, inicio: 0, duracion: 0.12, volumen: 0.05 },
    { frecuencia: 523.25, inicio: 0.09, duracion: 0.14, volumen: 0.05 },
  ],
  // El único con algo más de presencia: Do mayor arpegiado (Do5, Mi5, Sol5).
  enviado: [
    { frecuencia: 523.25, inicio: 0, duracion: 0.14, volumen: 0.07 },
    { frecuencia: 659.25, inicio: 0.05, duracion: 0.14, volumen: 0.07 },
    { frecuencia: 783.99, inicio: 0.1, duracion: 0.14, volumen: 0.075 },
  ],
};

/** Lo que la pantalla del caso sabe en cada dibujo; de dos observaciones seguidas salen los momentos. */
export type Observacion = {
  vista: string;
  /** Cuántos agentes entregaron su resultado en la corrida actual. */
  resultados: number;
  /** «Aprobar y enviar» confirmado. */
  enviado: boolean;
};

/**
 * Momentos que suenan entre dos observaciones. La primera solo fija la base: abrir un caso que ya avanzó no
 * suena. Si la carta queda lista en el mismo cambio en que termina el último agente, suena solo la carta.
 */
export function momentosNuevos(antes: Observacion | null, ahora: Observacion): Momento[] {
  if (!antes) return [];
  if (!antes.enviado && ahora.enviado) return ['enviado'];
  if (antes.vista === 'equipo' && ahora.vista === 'aprobacion') return ['carta'];
  if (ahora.vista === 'equipo' && ahora.resultados > antes.resultados) return ['paso'];
  return [];
}

export type Opciones = {
  crearContexto: () => AudioContext | null;
  ahora: () => number;
  almacen: () => Storage | null;
  /** ¿La persona ya tocó, hizo clic o tecleó en esta página? */
  hayGesto: () => boolean;
};

export type Sonidos = {
  tocar: (momento: Momento) => boolean;
  silenciado: () => boolean;
  silenciar: (silencio: boolean) => void;
  suscribir: (oyente: () => void) => () => void;
  /** Tras un gesto: deja el audio listo para que el primer sonido no llegue tarde. */
  preparar: () => void;
};

export function crearSonidos({ crearContexto, ahora, almacen, hayGesto }: Opciones): Sonidos {
  let contexto: AudioContext | null | undefined; // undefined: todavía no se intentó crear
  let ultimoPaso = Number.NEGATIVE_INFINITY;
  const oyentes = new Set<() => void>();

  function silenciado(): boolean {
    try {
      return almacen()?.getItem(CLAVE_SONIDO) === APAGADO;
    } catch {
      return false;
    }
  }

  function silenciar(silencio: boolean): void {
    try {
      const s = almacen();
      if (silencio) s?.setItem(CLAVE_SONIDO, APAGADO);
      else s?.removeItem(CLAVE_SONIDO);
    } catch {
      // Sin almacenamiento la preferencia no se recuerda; el botón sigue funcionando en esta visita.
    }
    oyentes.forEach(o => o());
  }

  function audio(): AudioContext | null {
    if (contexto === undefined) {
      try {
        contexto = crearContexto();
      } catch {
        contexto = null;
      }
    }
    return contexto;
  }

  function preparar(): void {
    if (silenciado() || !hayGesto()) return;
    const c = audio();
    if (c?.state === 'suspended') void c.resume().catch(() => undefined);
  }

  function tocar(momento: Momento): boolean {
    if (silenciado() || !hayGesto()) return false;
    if (momento === 'paso') {
      const t = ahora();
      if (t - ultimoPaso < ENTRE_PASOS_MS) return false;
      ultimoPaso = t;
    }
    const c = audio();
    if (!c) return false;
    try {
      if (c.state === 'running') {
        programar(c, NOTAS[momento]);
      } else {
        const pedido = ahora();
        void c.resume().then(
          () => {
            if (ahora() - pedido <= DEMORA_MAXIMA_MS) programar(c, NOTAS[momento]);
          },
          () => undefined,
        );
      }
      return true;
    } catch {
      return false;
    }
  }

  return {
    tocar,
    silenciado,
    silenciar,
    preparar,
    suscribir: oyente => {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
  };
}

function programar(c: AudioContext, notas: readonly Nota[]): void {
  const filtro = c.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 1800;
  filtro.connect(c.destination);
  const base = c.currentTime + 0.01;
  for (const n of notas) {
    const inicio = base + n.inicio;
    const fin = inicio + n.duracion;
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = n.frecuencia;
    const volumen = c.createGain();
    // Entrada de 8 ms (sin clic) y caída exponencial hasta el silencio.
    volumen.gain.setValueAtTime(0, inicio);
    volumen.gain.linearRampToValueAtTime(n.volumen, inicio + 0.008);
    volumen.gain.exponentialRampToValueAtTime(0.0001, fin);
    osc.connect(volumen);
    volumen.connect(filtro);
    osc.start(inicio);
    osc.stop(fin + 0.02);
  }
}

// --- Instancia del navegador -------------------------------------------------------------------------------

let gestoPropio = false;

/** Para navegadores sin `navigator.userActivation`: la pantalla avisa del primer gesto. */
export function notarGesto(): void {
  gestoPropio = true;
}

type VentanaConAudio = Window & { webkitAudioContext?: typeof AudioContext };

export const sonidos: Sonidos = crearSonidos({
  crearContexto: () => {
    if (typeof window === 'undefined') return null;
    const Contexto = window.AudioContext ?? (window as VentanaConAudio).webkitAudioContext;
    return Contexto ? new Contexto() : null;
  },
  ahora: () => (typeof performance === 'undefined' ? Date.now() : performance.now()),
  almacen: () => {
    try {
      return typeof window === 'undefined' ? null : window.localStorage;
    } catch {
      return null;
    }
  },
  hayGesto: () => {
    if (typeof navigator === 'undefined') return false;
    return navigator.userActivation ? navigator.userActivation.hasBeenActive || gestoPropio : gestoPropio;
  },
});

/** Otra pestaña cambió la preferencia. */
if (typeof window !== 'undefined') {
  window.addEventListener('storage', e => {
    if (e.key === CLAVE_SONIDO) window.dispatchEvent(new Event(EVENTO));
  });
}

export function suscribirSonido(oyente: () => void): () => void {
  const quitar = sonidos.suscribir(oyente);
  window.addEventListener(EVENTO, oyente);
  return () => {
    quitar();
    window.removeEventListener(EVENTO, oyente);
  };
}
