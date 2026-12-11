// Reglas de privacidad del grabador (scripts/video/privacidad.ts): el mismo código que corre en el navegador.
import { describe, expect, it } from 'vitest';
import { correosPrivados, DOMINIOS_PUBLICOS, REGLAS_PRIVACIDAD } from '../../scripts/video/privacidad';

type Tramo = { inicio: number; largo: number };
const tramosPrivados = new Function(`${REGLAS_PRIVACIDAD}\nreturn tramosPrivados;`)() as (
  texto: string, publicos: readonly string[], privados: readonly string[],
) => Tramo[];

const PERSONAS = correosPrivados('mariana@example.com', 'Buzon.Demo@ejemplo.test', undefined);
const tapado = (texto: string) => tramosPrivados(texto, DOMINIOS_PUBLICOS, PERSONAS).map(t => texto.slice(t.inicio, t.inicio + t.largo));

describe('privacidad del grabador', () => {
  it('deja ver el canal público de la tienda que encontró el Detective', () => {
    expect(DOMINIOS_PUBLICOS).toContain('coppel.com');
    expect(tapado('Correo atencion@coppel.com Fuente centrodeayuda.coppel.com')).toEqual([]);
    expect(tapado('Escribe a clientes@centrodeayuda.coppel.com')).toEqual([]);
  });

  it('tapa siempre los correos de personas, aunque cambien las mayúsculas', () => {
    expect(tapado('De: Mariana Torres <Mariana@Example.com>')).toEqual(['Mariana@Example.com']);
    expect(tapado('Modo demostración: va a buzon.demo@ejemplo.test')).toEqual(['buzon.demo@ejemplo.test']);
  });

  it('tapa cualquier otro correo, también uno que solo imita el dominio de la tienda', () => {
    expect(tapado('alguien@gmail.com')).toEqual(['alguien@gmail.com']);
    expect(tapado('quejas@coppel.com.mx')).toEqual(['quejas@coppel.com.mx']);
    expect(tapado('soporte@falsocoppel.com')).toEqual(['soporte@falsocoppel.com']);
  });

  it('una persona con un correo del dominio de la tienda sigue tapada', () => {
    const texto = 'empleado@coppel.com';
    expect(tramosPrivados(texto, DOMINIOS_PUBLICOS, correosPrivados('empleado@coppel.com'))).toHaveLength(1);
  });

  it('tapa los enlaces privados de un caso o una suscripción', () => {
    expect(tapado('https://reclamo-listo-omega.vercel.app/caso/abc-123 listo')).toEqual(['https://reclamo-listo-omega.vercel.app/caso/abc-123']);
    expect(tapado('https://x.test/suscripcion/k9')).toEqual(['https://x.test/suscripcion/k9']);
  });

  it('correosPrivados normaliza, quita vacíos y repetidos', () => {
    expect(correosPrivados(' A@B.co ', undefined, ['a@b.co', '', 'c@d.co'])).toEqual(['a@b.co', 'c@d.co']);
  });
});
