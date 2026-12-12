// Teclado de «Tu nombre» y «Tu correo» en toda aprobación (R19): Enter en el nombre pasa al correo y Enter en el
// correo aprueba. Lo comparten la aprobación común (ticket, vuelo) y la de cobros para que se comporten igual.

export const ID_CAMPO_NOMBRE = 'campo-nombre';
export const ID_CAMPO_CORREO = 'campo-correo';

/** Lo que se usa del evento de teclado: así se prueba sin navegador. */
type Tecla = { key: string; preventDefault: () => void; nativeEvent?: { isComposing?: boolean } };

/** Enter ejecuta `accion` y no hace nada más. Mientras se compone un carácter (IME), Enter es del teclado. */
export function alEnter(accion: () => void): (e: Tecla) => void {
  return e => {
    if (e.key !== 'Enter' || e.nativeEvent?.isComposing) return;
    e.preventDefault();
    accion();
  };
}

/**
 * Atributos de los dos campos. `alListo` es lo que hace Enter en «Tu correo» (aprobar, si todo está completo).
 * En el celular, la tecla del nombre dice «Siguiente» y la del correo, «Enviar».
 */
export function camposPersona(alListo: () => void) {
  return {
    nombre: {
      id: ID_CAMPO_NOMBRE,
      name: 'name',
      autoComplete: 'name',
      autoCapitalize: 'words',
      enterKeyHint: 'next',
      onKeyDown: alEnter(() => document.getElementById(ID_CAMPO_CORREO)?.focus()),
    },
    correo: {
      id: ID_CAMPO_CORREO,
      name: 'email',
      type: 'email',
      inputMode: 'email',
      autoComplete: 'email',
      autoCapitalize: 'none',
      spellCheck: false,
      enterKeyHint: 'send',
      maxLength: 254,
      onKeyDown: alEnter(alListo),
    },
  } as const;
}
