import { describe, expect, it } from 'vitest';
import { correoValido, enLista, loQueFalta, type DatosInicio } from '@/components/validarInicio';

const completo: DatosInicio = {
  relato: 'Compré una pantalla y dejó de encender.',
  tieneNotaDeVoz: false,
  tieneFoto: true,
  nombre: 'Mariana Torres',
  correo: 'mariana@example.com',
};

describe('loQueFalta', () => {
  it('con todo, no falta nada', () => {
    expect(loQueFalta(completo, 'MX')).toEqual([]);
  });

  it('lista lo que falta en el orden de la pantalla', () => {
    expect(loQueFalta({ relato: '', tieneNotaDeVoz: false, tieneFoto: false, nombre: '', correo: '' }, 'MX'))
      .toEqual(['contarnos qué pasó', 'la foto de tu ticket', 'tu nombre', 'tu correo']);
  });

  it('el relato necesita 15 caracteres, sin contar espacios de los extremos', () => {
    expect(loQueFalta({ ...completo, relato: '   no enciende   ' }, 'MX')).toEqual(['contarnos qué pasó']);
    expect(loQueFalta({ ...completo, relato: 'Ya no enciende.' }, 'MX')).toEqual([]);
  });

  it('una nota de voz reemplaza al relato escrito', () => {
    expect(loQueFalta({ ...completo, relato: '', tieneNotaDeVoz: true }, 'MX')).toEqual([]);
  });

  it('distingue un correo vacío de uno mal escrito', () => {
    expect(loQueFalta({ ...completo, correo: 'mariana@' }, 'MX')).toEqual(['un correo válido']);
  });

  it('en Chile dice boleta', () => {
    expect(loQueFalta({ ...completo, tieneFoto: false }, 'CL')).toEqual(['la foto de tu boleta']);
  });
});

describe('correoValido', () => {
  it('acepta correos comunes y rechaza los incompletos', () => {
    expect(correoValido(' mariana@example.com ')).toBe(true);
    expect(correoValido('mariana@example')).toBe(false);
    expect(correoValido('mariana example.com')).toBe(false);
    expect(correoValido('')).toBe(false);
  });
});

describe('enLista', () => {
  it('une con comas y una «y» final', () => {
    expect(enLista([])).toBe('');
    expect(enLista(['tu nombre'])).toBe('tu nombre');
    expect(enLista(['tu nombre', 'tu correo'])).toBe('tu nombre y tu correo');
    expect(enLista(['a', 'b', 'c'])).toBe('a, b y c');
  });
});
