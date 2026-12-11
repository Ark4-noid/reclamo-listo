// Lista local de «Mis casos» (docs/spec/v2/04-mis-casos.md §1). Clave `rl.casos.v1` en localStorage.
// Solo tipo, id, título, subtipo y fecha: nunca nombre, correo, montos ni carta (lo exige el esquema estricto).
// Tolerante: datos corruptos se descartan sin romper la página y, sin almacenamiento, todo sigue funcionando.
import { CasoGuardado } from '@/contracts';

export const CLAVE_CASOS = 'rl.casos.v1';
export const MAXIMO_CASOS = 50;
const EVENTO = 'rl:casos';

export type NuevoCasoGuardado = Omit<CasoGuardado, 'guardadoEn'>;

function almacen(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null; // modo privado estricto o almacenamiento bloqueado
  }
}

/** ¿Se puede escribir? Prueba real: en algunos modos privados `localStorage` existe pero lanza al escribir. */
export function almacenDisponible(s: Storage | null = almacen()): boolean {
  if (!s) return false;
  try {
    const prueba = `${CLAVE_CASOS}:prueba`;
    s.setItem(prueba, '1');
    s.removeItem(prueba);
    return true;
  } catch {
    return false;
  }
}

function textoCrudo(s: Storage | null): string | null {
  try {
    return s?.getItem(CLAVE_CASOS) ?? null;
  } catch {
    return null;
  }
}

/** Interpreta el texto guardado: descarta lo que no cumple el esquema, repetidos y el exceso. */
export function interpretarCasos(texto: string | null): CasoGuardado[] {
  if (!texto) return [];
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    return [];
  }
  if (!Array.isArray(datos)) return [];
  const vistos = new Set<string>();
  const casos: CasoGuardado[] = [];
  for (const d of datos) {
    const r = CasoGuardado.safeParse(d);
    if (!r.success) continue;
    const llave = `${r.data.tipo}:${r.data.id}`;
    if (vistos.has(llave)) continue;
    vistos.add(llave);
    casos.push(r.data);
  }
  return ordenar(casos).slice(0, MAXIMO_CASOS);
}

const ordenar = (casos: CasoGuardado[]) => [...casos].sort((a, b) => b.guardadoEn.localeCompare(a.guardadoEn));

function escribir(casos: CasoGuardado[], s: Storage | null = almacen()): void {
  if (!s) return;
  try {
    if (casos.length === 0) s.removeItem(CLAVE_CASOS);
    else s.setItem(CLAVE_CASOS, JSON.stringify(ordenar(casos).slice(0, MAXIMO_CASOS)));
  } catch {
    return; // lleno o bloqueado: la lista no cambia, la página sigue
  }
  window.dispatchEvent(new Event(EVENTO));
}

export function leerCasos(s: Storage | null = almacen()): CasoGuardado[] {
  return interpretarCasos(textoCrudo(s));
}

/**
 * Agrega un caso o, si ya estaba, actualiza su título y subtipo conservando cuándo se guardó.
 * Un título vacío no reemplaza uno conocido.
 */
export function guardarCaso(nuevo: NuevoCasoGuardado, ahora: Date = new Date(), s: Storage | null = almacen()): void {
  const titulo = nuevo.titulo.trim().slice(0, 120);
  const casos = leerCasos(s);
  const previo = casos.find(c => c.tipo === nuevo.tipo && c.id === nuevo.id);
  const entrada = CasoGuardado.safeParse({
    tipo: nuevo.tipo,
    id: nuevo.id,
    titulo: titulo || previo?.titulo || '',
    subtipo: nuevo.subtipo ?? previo?.subtipo ?? null,
    guardadoEn: previo?.guardadoEn ?? ahora.toISOString(),
  });
  if (!entrada.success) return;
  if (previo && previo.titulo === entrada.data.titulo && previo.subtipo === entrada.data.subtipo) return;
  escribir([entrada.data, ...casos.filter(c => c !== previo)], s);
}

/** Quita un caso de ESTE dispositivo. El caso sigue existiendo en el servidor y su enlace funciona. */
export function quitarCaso(tipo: CasoGuardado['tipo'], id: string, s: Storage | null = almacen()): void {
  escribir(leerCasos(s).filter(c => !(c.tipo === tipo && c.id === id)), s);
}

/** Quita todos los casos de este dispositivo. No borra nada en el servidor. */
export function quitarTodos(s: Storage | null = almacen()): void {
  escribir([], s);
}

// --- Suscripción para useSyncExternalStore -------------------------------------------------------

let ultimoTexto: string | null | undefined;
let ultimaLista: CasoGuardado[] = [];

/** Misma referencia mientras el texto guardado no cambie (useSyncExternalStore lo exige). */
export function instantaneaCasos(): CasoGuardado[] {
  const texto = textoCrudo(almacen());
  if (texto !== ultimoTexto) {
    ultimoTexto = texto;
    ultimaLista = interpretarCasos(texto);
  }
  return ultimaLista;
}

/** Avisa de cambios en esta pestaña (evento propio) y en otras (evento `storage`). */
export function suscribirCasos(aviso: () => void): () => void {
  const enOtra = (e: StorageEvent) => { if (e.key === null || e.key === CLAVE_CASOS) aviso(); };
  window.addEventListener(EVENTO, aviso);
  window.addEventListener('storage', enOtra);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener('storage', enOtra);
  };
}
