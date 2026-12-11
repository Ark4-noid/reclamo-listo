// Reglas de la pantalla de aprobación (docs/spec/v2/01-flujo.md §3 y 10-cambios-de-revision.md R5 y R17).
// Sin React: lo que decide la pantalla se prueba aquí.
import { Persona, type Caso, type Pais } from '@/contracts';

/** Lo que la persona escribe en «Te toca a ti». */
export type BorradorPersona = { nombre: string; correo: string };

export const BORRADOR_VACIO: BorradorPersona = { nombre: '', correo: '' };

export type Faltante = 'nombre' | 'correo' | 'correo_valido';

const PALABRA_FALTANTE: Record<Faltante, string> = {
  nombre: 'tu nombre',
  correo: 'tu correo',
  correo_valido: 'un correo válido',
};

/** Largo máximo del nombre (el mismo del contrato `Persona`). */
export const NOMBRE_MAX = 80;

/** Qué le falta al borrador para ser una `Persona` del contrato, en el orden de los campos. */
export function faltantesPersona(borrador: BorradorPersona): Faltante[] {
  const faltan: Faltante[] = [];
  const nombre = borrador.nombre.trim();
  if (nombre.length < 2 || nombre.length > NOMBRE_MAX) faltan.push('nombre');
  const correo = borrador.correo.trim();
  if (correo === '') faltan.push('correo');
  else if (!Persona.shape.correo.safeParse(correo).success) faltan.push('correo_valido');
  return faltan;
}

/** «Te falta: tu nombre y tu correo.» · null si no falta nada. */
export function textoFalta(faltan: readonly Faltante[]): string | null {
  if (faltan.length === 0) return null;
  const palabras = faltan.map(f => PALABRA_FALTANTE[f]);
  const lista = palabras.length === 1 ? palabras[0] : `${palabras.slice(0, -1).join(', ')} y ${palabras.at(-1)}`;
  return `Te falta: ${lista}.`;
}

/** El borrador como `Persona` del contrato (sin espacios de más), o null si todavía no alcanza. */
export function personaDe(borrador: BorradorPersona): Persona | null {
  const r = Persona.safeParse({ nombre: borrador.nombre.trim(), correo: borrador.correo.trim() });
  return r.success ? r.data : null;
}

/** Los casos anteriores a la v2 (y los creados con el formulario) ya traen persona: no se pide. */
export function pidePersona(caso: Pick<Caso, 'persona'>): boolean {
  return caso.persona === null;
}

/** País con el que se preparó la carta: el del caso o, si falta, el de los hechos. */
export function paisDelCaso(caso: Pick<Caso, 'pais' | 'hechos'>): Pais {
  return caso.pais ?? caso.hechos?.pais ?? 'MX';
}

/**
 * País sin certeza (01 §3): la clasificación no lo leyó del documento (zona horaria o supuesto),
 * o el caso todavía no tiene país. Los casos sin clasificación (formulario anterior) lo eligieron a mano.
 */
/**
 * Solo los casos de la entrada única traen clasificación, y solo ellos pueden cambiar el país (POST /datos, detrás
 * de ENTRADA_UNICA). Un caso del formulario actual (clasificación null) nunca muestra el selector ni llama a /datos.
 */
export function paisSinCerteza(caso: Pick<Caso, 'pais' | 'clasificacion'>): boolean {
  if (caso.clasificacion === null) return false;
  return caso.pais === null || caso.clasificacion.paisOrigen !== 'documento';
}

export const NOMBRE_PAIS: Readonly<Record<Pais, string>> = { MX: 'México', CL: 'Chile' };

export function otroPais(pais: Pais): Pais {
  return pais === 'MX' ? 'CL' : 'MX';
}

/** `versionEsperada` de `POST /api/casos/:id/datos`: la versión de los datos que la persona ve (`Caso.versionDatos`). */
export function versionEsperadaDatos(caso: Pick<Caso, 'versionDatos'>): number {
  return caso.versionDatos;
}

/** Datos de la firma: lo que hay en el caso o lo que la persona va escribiendo. null = «[Tu nombre]». */
export function firmaDe(caso: Pick<Caso, 'persona'>, borrador: BorradorPersona): { nombre: string | null; correo: string | null } {
  if (caso.persona) return { nombre: caso.persona.nombre, correo: caso.persona.correo };
  const nombre = borrador.nombre.trim();
  const correo = borrador.correo.trim();
  return { nombre: nombre === '' ? null : nombre, correo: correo === '' ? null : correo };
}

export type BloqueoAprobar = 'falta' | 'editando' | 'ocupado';

/**
 * Única guarda de la aprobación: la usan el botón y el Enter del correo. Con el editor de la carta abierto
 * no se aprueba (se enviaría una versión distinta de la que la persona está cambiando). null = se puede.
 */
export function bloqueoAprobar(estado: { faltan: readonly Faltante[]; editando: boolean; ocupado: boolean }): BloqueoAprobar | null {
  if (estado.ocupado) return 'ocupado';
  if (estado.editando) return 'editando';
  if (estado.faltan.length > 0) return 'falta';
  return null;
}
