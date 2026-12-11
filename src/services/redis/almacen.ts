// Acceso mínimo a Redis que usa el repositorio. Todo lo que debe ser atómico vive en un guion Lua:
// Redis ejecuta cada guion de una sola vez, sin intercalar otras órdenes.
// Los valores viajan como texto: el repositorio serializa y compara el JSON exacto.
import { Redis, type SetCommandOptions } from '@upstash/redis';

export type NombreGuion = 'iniciar' | 'confirmar' | 'evento' | 'soltar' | 'contar' | 'crearJuntas' | 'datos' | 'indexarCorreo' | 'crearIdempotente' | 'plazos';

export interface AlmacenRedis {
  get(clave: string): Promise<string | null>;
  /** `ex` en segundos, `px` en milisegundos. Con `nx`, devuelve false si la clave ya existía. */
  set(clave: string, valor: string, opciones?: { ex?: number; px?: number; nx?: boolean }): Promise<boolean>;
  del(...claves: string[]): Promise<void>;
  lrange(clave: string, inicio: number, fin: number): Promise<string[]>;
  /** Ejecuta un guion atómico. Devuelve su resultado como texto. */
  ejecutar(guion: NombreGuion, claves: string[], args: string[]): Promise<string>;
}

/**
 * Guiones Lua. `src/services/redis/almacenMemoria.ts` reproduce cada uno en JavaScript para las
 * pruebas: si se cambia uno, se cambia el otro.
 */
export const GUIONES: Record<NombreGuion, string> = {
  // R8: agregado + agenda atómicos; reservas NX nunca sobreviven al agregado.
  plazos: `
if ARGV[1] == 'guardar' then
  if (redis.call('GET', KEYS[1]) or '') ~= ARGV[6] then return 'conflicto' end
  redis.call('SET', KEYS[1], ARGV[2], 'PXAT', ARGV[3])
  if ARGV[5] == '' then redis.call('ZREM', KEYS[2], ARGV[4])
  else redis.call('ZADD', KEYS[2], ARGV[5], ARGV[4]) end
  return 'ok'
elseif ARGV[1] == 'hasta' then
  return cjson.encode(redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', ARGV[2], 'LIMIT', 0, ARGV[3]))
elseif ARGV[1] == 'limpiar' then
  if redis.call('EXISTS', KEYS[1]) == 0 then redis.call('ZREM', KEYS[2], ARGV[2]) end
  return 'ok'
elseif ARGV[1] == 'reservar' then
  local ttl = redis.call('PTTL', KEYS[1])
  if ttl <= 0 then return 'vencido' end
  if redis.call('SET', KEYS[2], '1', 'NX', 'PX', ttl) then return 'ok' end
  return 'ocupado'
end
return 'invalido'`,

  // Recibo y destino/archivos nacen juntos. KEYS[1] apunta a KEYS[2]; ARGV: valor/venceMs por clave.
  // Desviación aceptada para Upstash de un nodo: la referencia leída puede ser una clave fuera
  // de KEYS. No es portable a Redis Cluster; allí debe resolverse el recibo antes del guion.
  crearIdempotente: `
local referencia = redis.call('GET', KEYS[1])
if referencia then
  local existente = redis.call('GET', referencia)
  if existente then return existente end
end
for i = 1, #KEYS do redis.call('SET', KEYS[i], ARGV[i * 2 - 1], 'PXAT', ARGV[i * 2]) end
return ARGV[3]`,
  // R4: conjunto ordenado, sin correos en claves y con vencimiento del último miembro.
  indexarCorreo: `
local vence = tonumber(ARGV[2])
local ahora = tonumber(ARGV[3])
if vence > ahora then redis.call('ZADD', KEYS[1], vence, ARGV[1])
else redis.call('ZREM', KEYS[1], ARGV[1]) end
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ahora)
local ultimo = redis.call('ZREVRANGE', KEYS[1], 0, 0, 'WITHSCORES')
if #ultimo == 0 then redis.call('DEL', KEYS[1])
else redis.call('PEXPIREAT', KEYS[1], ultimo[2]) end
return 'ok'`,
  // CAS de R17, excluyente con corrida y aprobación. KEYS: caso, corrida, envío, eventos.
  datos: `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 'conflicto' end
if redis.call('EXISTS', KEYS[2]) == 1 then return 'corrida' end
if redis.call('EXISTS', KEYS[3]) == 1 then return 'envio' end
redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
redis.call('DEL', KEYS[4])
return 'ok'`,
  // Adquiere la corrida. KEYS: caso, candado de corrida, eventos.
  // ARGV: caso esperado, caso nuevo, runId, vencimiento del candado en ms.
  iniciar: `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 'conflicto' end
if not redis.call('SET', KEYS[2], ARGV[3], 'NX', 'PX', ARGV[4]) then return 'ocupado' end
redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
redis.call('DEL', KEYS[3])
return 'ok'`,

  // Escribe el caso si nadie lo cambió desde que se leyó. KEYS: caso, candado de corrida, eventos,
  // y opcionalmente imagen a borrar en el mismo cierre (EV-91).
  // ARGV: caso esperado, caso nuevo, runId ('' = escritura fuera de la corrida),
  //       '1' para liberar el candado, y después los eventos que se agregan en el mismo paso.
  confirmar: `
if ARGV[3] ~= '' and redis.call('GET', KEYS[2]) ~= ARGV[3] then return 'obsoleta' end
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 'conflicto' end
local resto = redis.call('PTTL', KEYS[1])
if #ARGV > 4 and resto <= 0 then return 'obsoleta' end
redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
if #ARGV > 4 then
  for i = 5, #ARGV do redis.call('RPUSH', KEYS[3], ARGV[i]) end
  redis.call('PEXPIRE', KEYS[3], resto)
end
if ARGV[4] == '1' then
  redis.call('DEL', KEYS[2])
  if KEYS[4] then redis.call('DEL', KEYS[4]) end
end
return 'ok'`,

  // Agrega un evento de la corrida vigente. KEYS: candado de corrida, eventos, caso. ARGV: runId, evento.
  // La lista de eventos nunca queda sin vencimiento: si el caso ya venció (PTTL -2) o no tiene
  // vencimiento (-1), no se escribe y la corrida se trata como obsoleta. Lo mismo en 'confirmar'.
  evento: `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 'obsoleta' end
local resto = redis.call('PTTL', KEYS[3])
if resto <= 0 then return 'obsoleta' end
redis.call('RPUSH', KEYS[2], ARGV[2])
redis.call('PEXPIRE', KEYS[2], resto)
return 'ok'`,

  // Borra un candado solo si sigue siendo de quien lo tomó. KEYS: candado. ARGV: marca.
  soltar: `
if redis.call('GET', KEYS[1]) == ARGV[1] then redis.call('DEL', KEYS[1]) return 'ok' end
return 'ajeno'`,

  // Suma 1 a un contador y le pone vencimiento la primera vez. KEYS: contador. ARGV: vencimiento en s.
  contar: `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return tostring(n)`,

  // Crea varias claves con UN MISMO vencimiento absoluto, en un solo paso. Lo usa el módulo de suscripciones
  // (registro y captura); reclamos no lo usa. KEYS: las claves. ARGV: instante de vencimiento en ms desde
  // la época (PXAT) y, después, un valor por clave, en el mismo orden.
  crearJuntas: `
for i = 1, #KEYS do redis.call('SET', KEYS[i], ARGV[i + 1], 'PXAT', ARGV[1]) end
return 'ok'`,
};

/** Almacén sobre Upstash Redis (REST). */
export function crearAlmacenUpstash(conexion: { url: string; token: string }): AlmacenRedis {
  // Sin deserialización automática: se guarda y se lee el texto tal cual, para poder compararlo.
  const redis = new Redis({ url: conexion.url, token: conexion.token, automaticDeserialization: false });

  return {
    async get(clave) {
      const valor = await redis.get<string>(clave);
      return valor === null || valor === undefined ? null : String(valor);
    },
    async set(clave, valor, opciones = {}) {
      const o = {
        ...(opciones.ex !== undefined ? { ex: opciones.ex } : {}),
        ...(opciones.px !== undefined ? { px: opciones.px } : {}),
        ...(opciones.nx ? { nx: true } : {}),
      } as SetCommandOptions;
      const respuesta = await redis.set(clave, valor, o);
      return respuesta === 'OK';
    },
    async del(...claves) {
      if (claves.length > 0) await redis.del(...claves);
    },
    async lrange(clave, inicio, fin) {
      const valores = await redis.lrange<string>(clave, inicio, fin);
      return valores.map(String);
    },
    async ejecutar(guion, claves, args) {
      return String(await redis.eval<string[], string>(GUIONES[guion], claves, args));
    },
  };
}
