// Límites por IP y por acción, y tope diario de casos (docs/spec/02-arquitectura.md, sección 9).
//   limite:{accion}:ip:{ip}:{hora}   contador, vence en 1 hora
//   limite:dia:{fecha}               casos creados en el día, vence en 1 día
// Cada contador se suma con un guion atómico (INCR + EXPIRE la primera vez).
import type { AccionLimitada, ServicioLimites } from '@/contracts';
import type { AlmacenRedis } from './redis/almacen';

export const LIMITE_POR_HORA: Readonly<Record<AccionLimitada, number>> = { crear: 20, procesar: 40, aprobar: 40, avisos: 5 };

/**
 * Lecturas públicas (panel de Deska) por IP y por minuto. El panel refresca cada 60 s por caso:
 * esto deja margen para decenas de casos y frena un barrido de ids.
 */
export const LIMITE_LECTURA_POR_MINUTO = 60;

const MINUTO_S = 60;
const HORA_S = 3600;
const DIA_S = 86_400;

export type OpcionesLimites = {
  /** DAILY_CASE_LIMIT: tope de casos creados por día, entre todas las IP. */
  limiteDiario: number;
  ahora?: () => Date;
  /** Prefijo de las claves. Solo para pruebas contra un Redis real. */
  prefijo?: string;
};

/** La IP llega de una cabecera: se deja solo lo que puede tener una dirección y se acota el largo. */
function limpiarIp(ip: string): string {
  return ip.replace(/[^0-9a-zA-Z.:_-]/g, '').slice(0, 64) || 'desconocida';
}

/**
 * Límite de la lectura pública, con contador propio: `limite:publico:ip:{ip}:{minuto}`, vence en 1 minuto.
 * No comparte contador con crear, procesar ni aprobar.
 */
export function crearLimiteLectura(almacen: AlmacenRedis, o: Pick<OpcionesLimites, 'ahora' | 'prefijo'> = {}): (ip: string) => Promise<boolean> {
  const ahora = o.ahora ?? (() => new Date());
  return async (ip) => {
    const minuto = ahora().toISOString().slice(0, 16); // AAAA-MM-DDTHH:MM (UTC)
    const n = Number(await almacen.ejecutar('contar', [`${o.prefijo ?? ''}limite:publico:ip:${limpiarIp(ip)}:${minuto}`], [String(MINUTO_S)]));
    return n <= LIMITE_LECTURA_POR_MINUTO;
  };
}

export function crearLimitesRedis(almacen: AlmacenRedis, o: OpcionesLimites): ServicioLimites {
  const ahora = o.ahora ?? (() => new Date());
  const prefijo = o.prefijo ?? '';

  const contar = async (clave: string, venceS: number): Promise<number> =>
    Number(await almacen.ejecutar('contar', [`${prefijo}${clave}`], [String(venceS)]));

  return {
    async permitir(ip, accion) {
      const iso = ahora().toISOString();
      const hora = iso.slice(0, 13); // AAAA-MM-DDTHH (UTC)
      if (await contar(`limite:${accion}:ip:${limpiarIp(ip)}:${hora}`, HORA_S) > LIMITE_POR_HORA[accion]) return false;
      // El tope diario cuenta solo las creaciones que pasaron el límite por IP.
      if (accion === 'crear' && await contar(`limite:dia:${iso.slice(0, 10)}`, DIA_S) > o.limiteDiario) return false;
      return true;
    },
  };
}
