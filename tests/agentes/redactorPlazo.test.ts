import { expect, it } from 'vitest';
import { crearRedactor, topesDePalabras } from '@/agents/redactor';
import { textoCarta } from '@/contracts';
import { HECHOS, HOY_DEMO, PERSONA_EJEMPLO, derechoEjemplo } from '@/fakes/casoEjemplo';
import { normasPorId } from '@/legal';
import { contexto, modeloEnOrden } from './simulados';

it('el presupuesto y el borrador usan el cierre declarado, tres caracteres más y las mismas palabras', async () => {
  const normas = normasPorId(['mx-art82', 'mx-art92', 'mx-art93']);
  const entrada = { hechos: HECHOS, derecho: derechoEjemplo(), normas, nombre: PERSONA_EJEMPLO.nombre, version: 1, correccion: null };
  const parrafos = { asunto: 'Reclamo por pantalla', parrafoFalla: 'La pantalla dejó de encender.', parrafoPeticion: 'Solicito el cambio del producto.' };
  const { c } = contexto();
  const anterior = await crearRedactor(modeloEnOrden({ objeto: parrafos }))(entrada, c);
  const plazo = { dias: 10, unidad: 'naturales' as const };
  const actual = await crearRedactor(modeloEnOrden({ objeto: parrafos }))(entrada, { ...c, plazoRespuesta: plazo });
  const base = textoCarta(anterior), nuevo = textoCarta(actual);
  expect(nuevo.length - base.length).toBe(3);
  expect(nuevo.split(/\s+/)).toHaveLength(base.split(/\s+/).length);
  expect(nuevo).toContain('dentro de 10 días naturales.');
  expect(actual.plazoRespuesta).toEqual(plazo);
  // The production budget is in words: a three-character delta must not subtract three words.
  expect(topesDePalabras(HECHOS, normas, HOY_DEMO, plazo)).toEqual(topesDePalabras(HECHOS, normas, HOY_DEMO));
});
