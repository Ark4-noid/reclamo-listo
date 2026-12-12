// QA del 12-12, C4: los botones «Abrir mi reclamo» y «Abrir mi caso» de los recordatorios usaban el verde
// azulado anterior (#0f766e). Ahora llevan la tinta de la marca 2.0, en línea y con contraste AA.
import { describe, expect, it } from 'vitest';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';
import { ESTILO_BOTON_CORREO, SOBRE_TINTA_CORREO, TINTA_CORREO } from '@/services/correoMarca';
import { avisosCobro } from '@/services/tipos/cobro/avisos';
import { cuerpoAviso } from '@/services/tipos/defecto/correos';

const PERSONA = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };
const ENVIADO = '2026-12-12T15:00:00.000Z';
const URL_BASE = 'https://reclamolisto.test';

/** Luminancia relativa y contraste de WCAG 2.x. */
function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a: string, b: string) => {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (claro + 0.05) / (oscuro + 0.05);
};

const boton = (html: string, etiqueta: string) => new RegExp(`<a href="[^"]+" style="([^"]+)">${etiqueta}</a>`).exec(html)?.[1];

describe('botón principal de los correos de recordatorio', () => {
  const reclamo = cuerpoAviso(casoV2Ejemplo('defecto', { persona: PERSONA }), ENVIADO, URL_BASE).html;
  const cobro = avisosCobro(casoV2Ejemplo('cobro', { persona: PERSONA }), { ahora: new Date(ENVIADO), enviadoEn: ENVIADO, urlBase: URL_BASE }).correo!.html!;

  it('«Abrir mi reclamo» y «Abrir mi caso» llevan el mismo estilo de marca 2.0, en línea', () => {
    expect(boton(reclamo, 'Abrir mi reclamo')).toBe(ESTILO_BOTON_CORREO);
    expect(boton(cobro, 'Abrir mi caso')).toBe(ESTILO_BOTON_CORREO);
    expect(ESTILO_BOTON_CORREO).toContain(`background:${TINTA_CORREO}`);
    expect(ESTILO_BOTON_CORREO).toContain(`color:${SOBRE_TINTA_CORREO}`);
  });

  it('ya no queda el verde azulado anterior', () => {
    for (const html of [reclamo, cobro]) expect(html.toLowerCase()).not.toContain('#0f766e');
  });

  it('el texto del botón cumple AA con holgura', () => {
    expect(contraste(TINTA_CORREO, SOBRE_TINTA_CORREO)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(TINTA_CORREO, SOBRE_TINTA_CORREO)).toBeGreaterThan(15);
  });
});
