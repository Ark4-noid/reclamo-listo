// Lo que el navegador recuerda del formulario de inicio.
// Nombre y correo: siempre (localStorage). Relato: mientras dure la pestaña (sessionStorage),
// para volver al inicio con los datos guardados si hay que subir otra foto.

const CLAVE_PERSONA = 'reclamo-listo:persona';
const CLAVE_RELATO = 'reclamo-listo:relato';

type PersonaGuardada = { nombre: string; correo: string };

function leer(almacen: () => Storage, clave: string): string | null {
  try {
    return almacen().getItem(clave);
  } catch {
    return null; // modo privado o almacenamiento bloqueado
  }
}

function escribir(almacen: () => Storage, clave: string, valor: string | null): void {
  try {
    if (valor === null) almacen().removeItem(clave);
    else almacen().setItem(clave, valor);
  } catch {
    // sin almacenamiento: el formulario funciona igual
  }
}

export function leerPersona(): PersonaGuardada {
  const vacia = { nombre: '', correo: '' };
  const texto = leer(() => window.localStorage, CLAVE_PERSONA);
  if (!texto) return vacia;
  try {
    const dato = JSON.parse(texto) as Partial<PersonaGuardada> | null;
    return {
      nombre: typeof dato?.nombre === 'string' ? dato.nombre : '',
      correo: typeof dato?.correo === 'string' ? dato.correo : '',
    };
  } catch {
    return vacia;
  }
}

export function guardarPersona(persona: PersonaGuardada): void {
  escribir(() => window.localStorage, CLAVE_PERSONA, JSON.stringify(persona));
}

/** «Olvidar mis datos»: borra de este navegador solo el nombre y el correo recordados. */
export function olvidarPersona(): void {
  escribir(() => window.localStorage, CLAVE_PERSONA, null);
}

export function leerRelato(): string {
  return leer(() => window.sessionStorage, CLAVE_RELATO) ?? '';
}

export function guardarRelato(relato: string): void {
  escribir(() => window.sessionStorage, CLAVE_RELATO, relato === '' ? null : relato);
}

export function olvidarRelato(): void {
  escribir(() => window.sessionStorage, CLAVE_RELATO, null);
}
