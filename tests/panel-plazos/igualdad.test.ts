// Una sola fuente de verdad: nucleo.js del panel es la copia generada de src/services/plazos.
// Si alguien cambia el núcleo o la tabla de normas sin volver a generar, esta prueba falla.
// Arreglo: npx tsx scripts/generar-panel-plazos.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { calcularPlazos, type EntradaPlazos } from '@/services/plazos/calcular';
import { NORMAS_TABLA } from '@/services/plazos/normas';
import { generarNucleo } from '../../scripts/generar-panel-plazos';
import { CARPETA_PLAZOS, cargarNucleo, type NucleoPanel } from './apoyo/cargar';

let nucleo: NucleoPanel;
beforeAll(async () => {
  nucleo = await cargarNucleo();
});

describe('nucleo.js del panel', () => {
  it('es idéntico a lo que genera el script desde el núcleo', async () => {
    const enDisco = readFileSync(join(CARPETA_PLAZOS, 'nucleo.js'), 'utf8').replaceAll('\r\n', '\n');
    expect(enDisco === (await generarNucleo()), 'nucleo.js difiere: corre npx tsx scripts/generar-panel-plazos.ts').toBe(true);
  });

  it('lleva la misma tabla de normas que la aplicación', () => {
    expect(nucleo.NORMAS_TABLA).toEqual(NORMAS_TABLA);
    expect(nucleo.NORMAS_TABLA.map(n => n.id).sort()).toEqual(
      ['cl-art20', 'cl-art21', 'cl-art3bis', 'mx-art56', 'mx-art77', 'mx-art92', 'mx-art93'],
    );
  });

  it('calcula lo mismo que el núcleo en una rejilla de entradas', () => {
    const fechas = ['2026-01-30', '2026-02-27', '2026-08-31', '2026-12-11', '2027-12-31', '2028-02-29'];
    const hoyes = ['2026-12-11', '2027-03-01', '2028-03-15'];
    let comparadas = 0;
    for (const pais of ['MX', 'CL'] as const)
      for (const fechaCompra of fechas)
        for (const modalidad of ['a_distancia', 'presencial', 'desconocida'] as const)
          for (const entrega of [null, 0, 3])
            for (const garantiaMeses of [null, 1, 12])
              for (const hoy of hoyes) {
                const fechaEntrega = entrega === null ? null
                  : new Date(Date.parse(`${fechaCompra}T00:00:00Z`) + entrega * 86_400_000).toISOString().slice(0, 10);
                const e: EntradaPlazos = { pais, fechaCompra, fechaEntrega, modalidad, tipo: 'producto', garantiaMeses };
                const contexto = { normas: NORMAS_TABLA };
                expect(nucleo.calcularPlazos(e, hoy, contexto)).toEqual(calcularPlazos(e, hoy, contexto));
                comparadas += 1;
              }
    expect(comparadas).toBe(2 * 6 * 3 * 3 * 3 * 3);
  });
});
