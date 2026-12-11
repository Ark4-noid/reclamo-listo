// Los dobles reconocen las imágenes de demo por contenido: la interfaz real sube toda foto como «ticket.jpg».
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { casoEjemplo } from '@/fakes';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { crearClasificadorFalso } from '@/fakes/clasificadorFalso';
import { documentoDemo, medidasImagen } from '@/fakes/imagenesDemo';

const PASE = new Uint8Array(readFileSync('demo/vuelo/pase-abordar-aero-demo.png'));
/** Cabecera mínima de un JPEG con un SOF0 de 314 × 764, como el que produce la reducción del navegador. */
const JPEG_PASE = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x3a, 0x02, 0xfc, 0x03, 0x01, 0x22, 0x00]);

describe('imágenes de demo por contenido', () => {
  it('lee las medidas de PNG y de JPEG', () => {
    expect(medidasImagen(PASE)).toEqual({ ancho: 764, alto: 314 });
    expect(medidasImagen(JPEG_PASE)).toEqual({ ancho: 764, alto: 314 });
    expect(medidasImagen(new Uint8Array([1, 2, 3]))).toBeNull();
  });

  it('el clasificador reconoce el pase aunque el archivo se llame ticket.jpg', async () => {
    const c = await crearClasificadorFalso({ vuelos: true })({ imagen: { mime: 'image/jpeg', bytes: JPEG_PASE }, nombreArchivo: 'ticket.jpg' });
    expect(c.tipo).toBe('pase_abordar');
    expect(documentoDemo(JPEG_PASE)).toBe('pase_abordar');
  });

  it('el lector de prueba responde lo que muestra el pase de demo, no un ticket de tienda', async () => {
    const lector = crearAgentesFalsos({ ...casoEjemplo(), tipo: 'vuelo', boleta: null }).lector;
    const leida = await lector({ imagen: { mime: 'image/jpeg', bytes: JPEG_PASE }, pais: 'MX' }, { hoy: '2026-12-11' } as never);
    expect(leida.tienda).toBe('Aero Demo');
    expect(leida.items[0]!.descripcion).toContain('AD 214');
    expect(leida.fechaCompra).toBe('2026-12-05');
  });

  it('el pase sin fecha impresa se reconoce como pase y el lector de prueba no le inventa fecha', async () => {
    const sinFecha = new Uint8Array(readFileSync('demo/vuelo/pase-abordar-aero-demo-sin-fecha.png'));
    expect(documentoDemo(sinFecha)).toBe('pase_abordar');
    const lector = crearAgentesFalsos({ ...casoEjemplo(), tipo: 'vuelo', boleta: null }).lector;
    const leida = await lector({ imagen: { mime: 'image/png', bytes: sinFecha }, pais: 'MX' }, { hoy: '2026-12-11' } as never);
    expect(leida.tienda).toBe('Aero Demo');
    expect(leida.fechaCompra).toBeNull();
  });
});

