// R18: la foto «desconocida» de la suite de integración tiene que ser de verdad algo que no es un documento.
// Antes usaba los bytes del ticket de demo con otro nombre, y el doble (que reconoce por contenido) lo clasificaba como ticket.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { crearClasificadorFalso } from '@/fakes/clasificadorFalso';
import { documentoDemo, medidasImagen } from '@/fakes/imagenesDemo';

const PAISAJE = new Uint8Array(readFileSync('tests/fixtures/paisaje.png'));
const TICKET = new Uint8Array(readFileSync('demo/mx/ticket-coppel.png'));
const TODAS = { suscripciones: true, vuelos: true, cobros: true };
const clasificar = (bytes: Uint8Array, nombreArchivo: string) =>
  crearClasificadorFalso(TODAS)({ imagen: { bytes, mime: 'image/png' }, nombreArchivo, zonaHoraria: 'America/Mexico_City' });

describe('foto que no es un documento (R18)', () => {
  it('el paisaje es un PNG válido que no coincide con ningún documento de demostración', () => {
    expect(medidasImagen(PAISAJE)).toEqual({ ancho: 640, alto: 480 });
    expect(documentoDemo(PAISAJE)).toBeNull();
    expect(Buffer.from(PAISAJE).equals(Buffer.from(TICKET))).toBe(false);
  });

  it('el doble lo clasifica como «otro» con confianza 0, con todas las banderas encendidas', async () => {
    expect(await clasificar(PAISAJE, 'paisaje.png')).toMatchObject({ tipo: 'otro', confianza: 0, senales: [] });
  });

  it('la causa de la falla: los bytes del ticket se reconocen por contenido aunque el archivo se llame paisaje.png', async () => {
    expect(await clasificar(TICKET, 'paisaje.png')).toMatchObject({ tipo: 'boleta', confianza: 0.98 });
  });
});
