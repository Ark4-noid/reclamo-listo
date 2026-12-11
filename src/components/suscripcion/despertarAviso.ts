// Despertar de la página en `vigilando` (docs/spec/suscripciones/01-flujo-y-pantallas.md, sección 4.0).
// Siempre hay una lectura armada, falte lo que falte. La espera se calcula solo con datos del
// servidor (`aviso.instante` y el `ahora` de la misma respuesta): el reloj del teléfono no se usa.
// Sin React ni DOM: solo temporizadores.

/** Margen tras el instante, para que el servidor ya haya hecho la transición. */
export const MARGEN_DESPERTAR_MS = 1_000;
/** Una espera larga se parte en tramos: al cumplirse cada uno se vuelve a leer y a calcular. */
export const TRAMO_DESPERTAR_MS = 30 * 60_000;
/** Llegó el instante y el registro sigue en `vigilando`: se insiste. */
export const REINTENTO_RAPIDO_MS = 2_000;
export const REINTENTOS_RAPIDOS = 30;
export const REINTENTO_LENTO_MS = 30_000;

/** Lo que el despertar necesita de cada lectura del registro. */
export type LecturaAviso =
  | { vigilando: true; instante: string; ahora: string }
  | { vigilando: false };

export type DespertarAviso = {
  /** Se llama con cada lectura del registro, venga de donde venga. Rearma o apaga el despertar. */
  ver: (lectura: LecturaAviso) => void;
  /** Una lectura no respondió mientras se vigilaba: se insiste. */
  fallo: () => void;
  detener: () => void;
  /** Milisegundos de la espera armada, o null si no hay ninguna. Para pruebas. */
  esperaArmada: () => number | null;
};

/** Cuánto esperar cuando faltan `faltaMs` para el instante. */
export function esperaHasta(faltaMs: number): number {
  return Math.min(faltaMs + MARGEN_DESPERTAR_MS, TRAMO_DESPERTAR_MS);
}

/** Cuánto esperar en el intento `n` (desde 1) después de que el instante ya pasó. */
export function esperaTrasInstante(n: number): number {
  return n <= REINTENTOS_RAPIDOS ? REINTENTO_RAPIDO_MS : REINTENTO_LENTO_MS;
}

export function crearDespertarAviso(leer: () => void): DespertarAviso {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let espera: number | null = null;
  let intentos = 0;
  let vigilando = false;

  const apagar = () => {
    if (temporizador !== undefined) clearTimeout(temporizador);
    temporizador = undefined;
    espera = null;
  };
  const armar = (ms: number) => {
    apagar();
    espera = ms;
    temporizador = setTimeout(() => {
      temporizador = undefined;
      espera = null;
      leer();
    }, ms);
  };
  const insistir = () => {
    intentos += 1;
    armar(esperaTrasInstante(intentos));
  };

  return {
    ver(lectura) {
      vigilando = lectura.vigilando;
      if (!lectura.vigilando) {
        intentos = 0;
        apagar();
        return;
      }
      const falta = Date.parse(lectura.instante) - Date.parse(lectura.ahora);
      if (Number.isFinite(falta) && falta > 0) {
        intentos = 0;
        armar(esperaHasta(falta));
      } else {
        insistir(); // ya es la hora (o la respuesta no trae fechas legibles) y sigue en vigilando
      }
    },
    fallo() {
      if (vigilando) insistir();
    },
    detener() {
      vigilando = false;
      apagar();
    },
    esperaArmada: () => espera,
  };
}
