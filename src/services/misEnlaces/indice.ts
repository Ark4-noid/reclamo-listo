// Lectura del índice por correo (docs/spec/v2/10-cambios-de-revision.md, R4).
//   persona:{huella}   conjunto ordenado · miembro `{tipo}:{id}` · puntaje `venceEn` (epoch en ms)
// El ALTA es del integrador (`@/services/indiceCorreo`, guion `indexarCorreo`). Aquí solo se lee: primero
// se quitan los miembros vencidos y después se devuelven los vigentes, en un solo guion atómico.
import { Redis } from '@upstash/redis';
import type { AltaIndiceCorreo } from '@/contracts';
import type { AlmacenMemoria } from '../redis/almacenMemoria';
import { claveIndice } from './huella';

export type TipoIndice = AltaIndiceCorreo['tipo'];
const TIPOS: readonly TipoIndice[] = ['caso', 'suscripcion', 'plazos'];

export type MiembroIndice = { tipo: TipoIndice; id: string; venceEn: number };

export interface IndicePersonas {
  /**
   * Quita los vencidos y devuelve una página de vigentes (desde la posición `inicio`, hasta `cantidad`), del que
   * vence más tarde al que vence antes. El orden por vencimiento NO es el de creación: quien lee recorre todas
   * las páginas y ordena por fecha de creación de cada registro.
   */
  leer(huella: string, ahora: Date, inicio: number, cantidad: number): Promise<MiembroIndice[]>;
}

/** `{tipo}:{id}` → miembro. Lo que no tiene esa forma se ignora (nunca se lanza por un dato extraño). */
export function leerMiembro(texto: string, venceEn: number): MiembroIndice | null {
  const corte = texto.indexOf(':');
  if (corte <= 0) return null;
  const tipo = texto.slice(0, corte) as TipoIndice;
  const id = texto.slice(corte + 1);
  if (!TIPOS.includes(tipo) || !/^[A-Za-z0-9_-]{1,64}$/.test(id) || !Number.isFinite(venceEn)) return null;
  return { tipo, id, venceEn };
}

// KEYS: persona:{huella}. ARGV: ahora en ms, inicio, fin (inclusive). Devuelve [miembro, puntaje, …].
export const GUION_LEER_INDICE = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
return redis.call('ZREVRANGE', KEYS[1], tonumber(ARGV[2]), tonumber(ARGV[3]), 'WITHSCORES')`;

function pares(plano: unknown[]): MiembroIndice[] {
  const salida: MiembroIndice[] = [];
  for (let i = 0; i + 1 < plano.length; i += 2) {
    const m = leerMiembro(String(plano[i]), Number(plano[i + 1]));
    if (m) salida.push(m);
  }
  return salida;
}

/** Índice sobre Upstash Redis, el mismo que usan los repositorios. */
export function crearIndiceUpstash(conexion: { url: string; token: string }): IndicePersonas {
  const redis = new Redis({ url: conexion.url, token: conexion.token, automaticDeserialization: false });
  return {
    async leer(huella, ahora, inicio, cantidad) {
      const plano = await redis.eval<string[], unknown[]>(GUION_LEER_INDICE, [claveIndice(huella)], [
        String(ahora.getTime()), String(inicio), String(inicio + cantidad - 1),
      ]);
      return pares(Array.isArray(plano) ? plano : []);
    },
  };
}

/**
 * Índice sobre el almacén en memoria (USE_FAKES y pruebas), donde escribe el mismo `indexarCorreo` del alta.
 * Filtra los vencidos al leer; el guion del alta ya los purga en cada escritura.
 */
export function crearIndiceSobreMemoria(almacen: Pick<AlmacenMemoria, 'miembros'>): IndicePersonas {
  return {
    async leer(huella, ahora, inicio, cantidad) {
      const vigentes = almacen.miembros(claveIndice(huella)).filter(m => m.puntaje > ahora.getTime()).slice(inicio, inicio + cantidad);
      return pares(vigentes.flatMap(m => [m.miembro, m.puntaje]));
    },
  };
}
