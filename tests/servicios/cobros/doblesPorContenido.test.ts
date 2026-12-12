// La interfaz real reduce toda foto a «ticket.jpg»: los dobles reconocen el estado de cuenta de demo por sus medidas.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { casoEjemplo } from '@/fakes';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { crearClasificadorFalso } from '@/fakes/clasificadorFalso';
import { documentoDemo } from '@/fakes/imagenesDemo';

const ESTADO = new Uint8Array(readFileSync('demo/mx/estado-cuenta-banco-demo.png'));
const TICKET = new Uint8Array(readFileSync('demo/mx/ticket-coppel.png'));
/** Cabecera mínima de un JPEG con SOF0 de 420 × 560, como la que deja la reducción del navegador. */
const JPEG_ESTADO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xa4, 0x02, 0x30, 0x03, 0x01, 0x22, 0x00]);
const hoy = { hoy: '2026-12-11' } as never;

describe('cobros: dobles por contenido', () => {
  it('el clasificador reconoce el estado de cuenta aunque el archivo se llame ticket.jpg', async () => {
    expect(documentoDemo(ESTADO)).toBe('estado_cuenta');
    expect(documentoDemo(JPEG_ESTADO)).toBe('estado_cuenta');
    const clasificar = crearClasificadorFalso({ cobros: true });
    const c = await clasificar({ imagen: { mime: 'image/jpeg', bytes: JPEG_ESTADO }, nombreArchivo: 'ticket.jpg' });
    expect(c).toMatchObject({ tipo: 'estado_cuenta', resumen: 'Estado de cuenta de Banco Demo' });
    // Sin la bandera, el camino no existe: no cae en «boleta» por el nombre del archivo.
    expect((await crearClasificadorFalso()({ imagen: { mime: 'image/jpeg', bytes: JPEG_ESTADO }, nombreArchivo: 'ticket.jpg' })).tipo).toBe('otro');
  });

  it('el lector de movimientos lee el estado de demo y no inventa movimientos en otra imagen de demo', async () => {
    const lector = crearAgentesFalsos({ ...casoEjemplo(), tipo: 'cobro' }).lectorMovimientos!;
    const leida = await lector({ imagen: { mime: 'image/jpeg', bytes: JPEG_ESTADO }, pais: 'MX' }, hoy);
    expect(leida.legible).toBe(true);
    expect(leida.movimientos.map(m => m.comercio)).toContain('Tienda Centro');
    expect(await lector({ imagen: { mime: 'image/png', bytes: TICKET }, pais: 'MX' }, hoy)).toEqual({ legible: false, movimientos: [], fechaCorte: null });
  });

  it('la imagen de demo es de México y de noviembre de 2026: país por documento y fecha de corte impresa', async () => {
    const clasificar = crearClasificadorFalso({ cobros: true });
    for (const zonaHoraria of ['America/Santiago', 'America/Mexico_City']) {
      for (const bytes of [ESTADO, JPEG_ESTADO]) {
        expect(await clasificar({ imagen: { mime: 'image/png', bytes }, nombreArchivo: 'ticket.jpg', zonaHoraria }))
          .toMatchObject({ tipo: 'estado_cuenta', pais: 'MX', paisOrigen: 'documento' });
      }
    }
    const lector = crearAgentesFalsos({ ...casoEjemplo(), tipo: 'cobro' }).lectorMovimientos!;
    const leida = await lector({ imagen: { mime: 'image/png', bytes: ESTADO }, pais: 'MX' }, hoy);
    expect(leida.fechaCorte).toBe('2026-11-30');
    expect(leida.anioSupuesto).toBeUndefined();
    expect(leida.movimientos.every(m => m.fecha >= '2026-11-01' && m.fecha <= '2026-11-30' && m.moneda === 'MXN')).toBe(true);
    // Mismos movimientos que antes: el cargo repetido de Tienda Centro por 1,299.00 sigue en las filas 3 y 4.
    expect(leida.movimientos.map(m => [m.n, m.comercio, m.monto])).toEqual([
      [1, 'Super del Valle', 642.5], [2, 'Gasolinera Ruta Cinco', 800], [3, 'Tienda Centro', 1299],
      [4, 'Tienda Centro', 1299], [5, 'Cine Demo', 149], [6, 'Farmacia Sur', 215.9],
    ]);
  });
});
