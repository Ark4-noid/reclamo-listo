// QA del 12-12, C1: «Qué adjuntar» decía «(reclamo.pdf)», pero el archivo baja como `reclamo-<tienda>.pdf`.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conNombreRealDelPdf, nombreArchivoPdf } from '@/lib/nombrePdf';

describe('nombre del PDF de la carta', () => {
  it('sale de la tienda: minúsculas, sin acentos ni signos', () => {
    expect(nombreArchivoPdf('Coppel')).toBe('reclamo-coppel.pdf');
    expect(nombreArchivoPdf('SUPER DEL VALLE, S.A.')).toBe('reclamo-super-del-valle-s-a.pdf');
    expect(nombreArchivoPdf('Aerolínea Ñandú')).toBe('reclamo-aerolinea-nandu.pdf');
    for (const vacio of [undefined, null, '', '¿?']) expect(nombreArchivoPdf(vacio)).toBe('reclamo-tienda.pdf');
  });

  it('«Qué adjuntar» muestra ese nombre en vez del genérico', () => {
    expect(conNombreRealDelPdf('Carta de reclamo en PDF (reclamo.pdf)', 'Coppel')).toBe('Carta de reclamo en PDF (reclamo-coppel.pdf)');
    expect(conNombreRealDelPdf('Solicitud de aclaración en PDF (reclamo.pdf)', 'Banco Demo')).toBe('Solicitud de aclaración en PDF (reclamo-banco-demo.pdf)');
    expect(conNombreRealDelPdf('Identificación oficial', 'Coppel')).toBe('Identificación oficial');
  });

  it('la ruta del PDF y la pantalla usan la misma función', () => {
    expect(readFileSync('src/app/api/casos/[id]/pdf/route.ts', 'utf8')).toContain('nombreArchivoPdf(caso.hechos?.tienda)');
    const adjuntos = readFileSync('src/components/escalamiento/AdjuntosTramite.tsx', 'utf8');
    expect(adjuntos).toContain('conNombreRealDelPdf(d, tienda)');
    expect(adjuntos).not.toContain('download="reclamo.pdf"');
  });
});
