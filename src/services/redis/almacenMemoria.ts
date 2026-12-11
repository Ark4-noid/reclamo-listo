// Redis simulado en memoria, para las pruebas. Reproduce en JavaScript los guiones de `almacen.ts`
// (cada uno corre sin `await`, así que es atómico igual que en Redis) y los vencimientos con un reloj propio.
import type { AlmacenRedis, NombreGuion } from './almacen';

type Entrada = { valor: string | string[] | Map<string, number>; vence: number | null };

export type AlmacenMemoria = AlmacenRedis & {
  /** Claves vivas, para inspeccionar en las pruebas. */
  claves(): string[];
  /** Milisegundos que le quedan a una clave; null si no vence o no existe. */
  restante(clave: string): number | null;
  miembros(clave: string): { miembro: string; puntaje: number }[];
};

export function crearAlmacenMemoria(ahora: () => Date = () => new Date()): AlmacenMemoria {
  const datos = new Map<string, Entrada>();
  const reloj = () => ahora().getTime();

  function entrada(clave: string): Entrada | undefined {
    const e = datos.get(clave);
    if (e && e.vence !== null && e.vence <= reloj()) {
      datos.delete(clave);
      return undefined;
    }
    return e;
  }

  const leer = (clave: string): string | null => {
    const e = entrada(clave);
    return e && typeof e.valor === 'string' ? e.valor : null;
  };

  /** SET … KEEPTTL */
  const reescribir = (clave: string, valor: string) => {
    datos.set(clave, { valor, vence: entrada(clave)?.vence ?? null });
  };

  /** PTTL: -2 si la clave no existe, -1 si no vence. */
  const pttl = (clave: string): number => {
    const e = entrada(clave);
    if (!e) return -2;
    return e.vence === null ? -1 : e.vence - reloj();
  };

  /** RPUSH + PEXPIRE */
  const agregar = (clave: string, valores: string[], resto: number) => {
    const e = entrada(clave);
    const lista = e && Array.isArray(e.valor) ? e.valor : [];
    lista.push(...valores);
    datos.set(clave, { valor: lista, vence: reloj() + resto });
  };

  const arg = (args: string[], i: number): string => {
    const v = args[i];
    if (v === undefined) throw new Error(`Falta el argumento ${i + 1} del guion`);
    return v;
  };

  const guiones: Record<NombreGuion, (claves: string[], args: string[]) => string> = {
    crearIdempotente(claves, args) {
      const referencia = leer(arg(claves, 0));
      const existente = referencia ? leer(referencia) : null;
      if (existente) return existente;
      claves.forEach((clave, i) => {
        const vence = Number(arg(args, i * 2 + 1));
        if (vence <= reloj()) datos.delete(clave);
        else datos.set(clave, { valor: arg(args, i * 2), vence });
      });
      return arg(args, 2);
    },
    indexarCorreo(claves, args) {
      const clave = arg(claves, 0);
      const e = entrada(clave);
      if (e && !(e.valor instanceof Map)) throw new Error('WRONGTYPE');
      const miembros = e?.valor instanceof Map ? new Map(e.valor) : new Map<string, number>();
      const vence = Number(arg(args, 1));
      const ahora = Number(arg(args, 2));
      if (vence > ahora) miembros.set(arg(args, 0), vence);
      else miembros.delete(arg(args, 0));
      for (const [miembro, puntaje] of miembros) if (puntaje <= ahora) miembros.delete(miembro);
      if (miembros.size === 0) datos.delete(clave);
      else datos.set(clave, { valor: miembros, vence: Math.max(...miembros.values()) });
      return 'ok';
    },
    plazos(claves, args) {
      const operacion = arg(args, 0);
      const principal = arg(claves, 0);
      if (operacion === 'guardar') {
        if ((leer(principal) ?? '') !== arg(args, 5)) return 'conflicto';
        datos.set(principal, { valor: arg(args, 1), vence: Number(arg(args, 2)) });
        const agenda = arg(claves, 1);
        const previo = entrada(agenda)?.valor;
        const miembros = previo instanceof Map ? previo : new Map<string, number>();
        if (arg(args, 4) === '') miembros.delete(arg(args, 3));
        else miembros.set(arg(args, 3), Number(arg(args, 4)));
        datos.set(agenda, { valor: miembros, vence: null });
        return 'ok';
      }
      if (operacion === 'hasta') {
        const miembros = entrada(principal)?.valor;
        return JSON.stringify(miembros instanceof Map ? [...miembros.entries()]
          .filter(([, score]) => score <= Number(arg(args, 1)))
          .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
          .slice(0, Number(arg(args, 2))).map(([id]) => id) : []);
      }
      if (operacion === 'limpiar') {
        if (!entrada(principal)) {
          const miembros = entrada(arg(claves, 1))?.valor;
          if (miembros instanceof Map) miembros.delete(arg(args, 1));
        }
        return 'ok';
      }
      if (operacion === 'reservar') {
        const restante = pttl(principal);
        if (restante <= 0) return 'vencido';
        const reserva = arg(claves, 1);
        if (entrada(reserva)) return 'ocupado';
        datos.set(reserva, { valor: '1', vence: reloj() + restante });
        return 'ok';
      }
      return 'invalido';
    },
    datos(claves, args) {
      const [caso, corrida, envio, eventos] = claves.map((_, i) => arg(claves, i));
      if (leer(caso!) !== arg(args, 0)) return 'conflicto';
      if (entrada(corrida!)) return 'corrida';
      if (entrada(envio!)) return 'envio';
      reescribir(caso!, arg(args, 1));
      datos.delete(eventos!);
      return 'ok';
    },
    iniciar(claves, args) {
      const [caso, candado, eventos] = [arg(claves, 0), arg(claves, 1), arg(claves, 2)];
      if (leer(caso) !== arg(args, 0)) return 'conflicto';
      if (leer(candado) !== null) return 'ocupado';
      datos.set(candado, { valor: arg(args, 2), vence: reloj() + Number(arg(args, 3)) });
      reescribir(caso, arg(args, 1));
      datos.delete(eventos);
      return 'ok';
    },
    confirmar(claves, args) {
      const [caso, candado, eventos] = [arg(claves, 0), arg(claves, 1), arg(claves, 2)];
      const runId = arg(args, 2);
      if (runId !== '' && leer(candado) !== runId) return 'obsoleta';
      if (leer(caso) !== arg(args, 0)) return 'conflicto';
      const resto = pttl(caso);
      if (args.length > 4 && resto <= 0) return 'obsoleta';
      reescribir(caso, arg(args, 1));
      if (args.length > 4) agregar(eventos, args.slice(4), resto);
      if (arg(args, 3) === '1') {
        datos.delete(candado);
        if (claves[3]) datos.delete(claves[3]);
      }
      return 'ok';
    },
    evento(claves, args) {
      const [candado, eventos, caso] = [arg(claves, 0), arg(claves, 1), arg(claves, 2)];
      if (leer(candado) !== arg(args, 0)) return 'obsoleta';
      const resto = pttl(caso);
      if (resto <= 0) return 'obsoleta';
      agregar(eventos, [arg(args, 1)], resto);
      return 'ok';
    },
    soltar(claves, args) {
      const candado = arg(claves, 0);
      if (leer(candado) !== arg(args, 0)) return 'ajeno';
      datos.delete(candado);
      return 'ok';
    },
    contar(claves, args) {
      const clave = arg(claves, 0);
      const n = Number(leer(clave) ?? '0') + 1;
      if (n === 1) datos.set(clave, { valor: '1', vence: reloj() + Number(arg(args, 0)) * 1000 });
      else reescribir(clave, String(n));
      return String(n);
    },
    crearJuntas(claves, args) {
      const vence = Number(arg(args, 0));
      // Como SET … PXAT: un instante ya pasado deja la clave sin existir.
      claves.forEach((clave, i) => {
        if (vence <= reloj()) datos.delete(clave);
        else datos.set(clave, { valor: arg(args, i + 1), vence });
      });
      return 'ok';
    },
  };

  return {
    async get(clave) {
      return leer(clave);
    },
    async set(clave, valor, opciones = {}) {
      if (opciones.nx && entrada(clave)) return false;
      const vence = opciones.px !== undefined ? reloj() + opciones.px
        : opciones.ex !== undefined ? reloj() + opciones.ex * 1000
        : null;
      datos.set(clave, { valor, vence });
      return true;
    },
    async del(...claves) {
      for (const clave of claves) datos.delete(clave);
    },
    async lrange(clave, inicio, fin) {
      const e = entrada(clave);
      if (!e || !Array.isArray(e.valor)) return [];
      return e.valor.slice(inicio, fin === -1 ? undefined : fin + 1);
    },
    async ejecutar(guion, claves, args) {
      return guiones[guion](claves, args);
    },
    claves() {
      return [...datos.keys()].filter(clave => entrada(clave) !== undefined);
    },
    restante(clave) {
      const e = entrada(clave);
      return e && e.vence !== null ? e.vence - reloj() : null;
    },
    miembros(clave) {
      const e = entrada(clave);
      return e?.valor instanceof Map ? [...e.valor].map(([miembro, puntaje]) => ({ miembro, puntaje })).sort((a, b) => b.puntaje - a.puntaje) : [];
    },
  };
}
