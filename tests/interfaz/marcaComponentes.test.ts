// Marca 2.0 · bloque B: los componentes de marca nuevos (NotaAgente, BurbujaAgente, FilaEquipo, ContadorPlazo,
// opción en tarjeta y fila punteada) usan solo tokens, y cada par de colores que ponen en pantalla pasa AA
// en claro y en oscuro (docs/diseno/decisiones-alineacion.md, decisión 1).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { porcentajeRestante } from '@/components/ui/barraPlazo';

const tokens = readFileSync('src/app/tokens.css', 'utf8');

/** Variables de color (#RRGGBB) del primer bloque que abre con `selector`. */
function variables(css: string, selector: string): Record<string, string> {
  const inicio = css.indexOf(selector);
  const bloque = css.slice(inicio, css.indexOf('}', inicio));
  const mapa: Record<string, string> = {};
  for (const m of bloque.matchAll(/(--ui-[a-z0-9-]+):\s*(#[0-9a-f]{6})\b/gi)) mapa[m[1]!] = m[2]!;
  return mapa;
}

const claro = variables(tokens, ':root, [data-theme="light"] {');
const oscuro = {
  ...claro,
  ...variables(tokens.slice(tokens.indexOf('@media (prefers-color-scheme: dark)')), ':root:not([data-theme="light"]) {'),
};
const MODOS = { claro, oscuro } as const;

function luminancia(hex: string): number {
  const canal = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

function contraste(a: string, b: string): number {
  const [clara, oscura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (clara + 0.05) / (oscura + 0.05);
}

const AGENTES = ['coordinador', 'escucha', 'lector', 'derechos', 'detective', 'redactor', 'revisor'] as const;

/** [texto, fondo, mínimo, dónde se usa] */
const PARES: readonly (readonly [string, string, number, string])[] = [
  ...AGENTES.map(a => ['--ui-text', `--ui-ag-${a}-bg`, 4.5, `NotaAgente y resultado de la tarjeta (${a})`] as const),
  ...AGENTES.map(a => ['--ui-muted', `--ui-ag-${a}-bg`, 4.5, `etiquetas del resultado sobre el tinte (${a})`] as const),
  ['--ui-text', '--ui-surface', 4.5, 'burbuja de pregunta, opción en tarjeta, fila punteada'],
  ['--ui-muted', '--ui-surface', 4.5, 'detalle de la opción, etiqueta de la fila, fecha del contador'],
  ['--ui-text', '--ui-surface-2', 4.5, 'burbuja del hilo'],
  ['--ui-muted', '--ui-surface-2', 4.5, '«para Derechos» en la burbuja del hilo'],
  ['--ui-text', '--ui-bg', 4.5, 'frase de la fila de caras'],
  ['--ui-text', '--ui-done-bg', 4.5, 'veredicto y contador de plazo'],
  ['--ui-muted', '--ui-done-bg', 4.5, 'fecha del contador dentro del veredicto'],
  ['--ui-brand-text', '--ui-done-bg', 4.5, 'cursiva del título del veredicto'],
  ['--ui-brand-text', '--ui-bg', 4.5, 'cursiva de los títulos de pantalla'],
  ['--ui-brand-text', '--ui-surface', 4.5, 'cursiva de un título dentro de una tarjeta'],
  ['--ui-on-primary', '--ui-primary', 4.5, 'tarjeta de tinta del seguimiento'],
  ['--ui-turn-fg', '--ui-turn-bg', 4.5, 'chip «Te toca a ti» del contador'],
  ['--ui-error-fg', '--ui-error-bg', 4.5, 'chip «Con un problema» del contador'],
  ['--ui-done-fg', '--ui-done-bg', 4.5, 'nota de voz lista'],
  // Gráficos y bordes de control: 3:1 (WCAG 1.4.11).
  ['--ui-control', '--ui-surface', 3, 'borde de la opción en tarjeta y de los botones secundarios'],
  ['--ui-primary', '--ui-surface', 3, 'anillo de la opción elegida y segmentos del indicador de pasos'],
  ['--ui-surface', '--ui-done-fg', 3, 'visto del punto hecho de la línea de tiempo'],
  ['--ui-done-fg', '--ui-surface', 3, 'punto y tramo hechos de la línea de tiempo'],
];

describe('contraste de los componentes de marca del bloque B', () => {
  for (const [modo, valores] of Object.entries(MODOS)) {
    for (const [texto, fondo, minimo, donde] of PARES) {
      it(`${modo}: ${texto} sobre ${fondo} ≥ ${minimo}:1 · ${donde}`, () => {
        const [a, b] = [valores[texto], valores[fondo]];
        expect(a, texto).toMatch(/^#/);
        expect(b, fondo).toMatch(/^#/);
        expect(contraste(a!, b!)).toBeGreaterThanOrEqual(minimo);
      });
    }
  }
});

describe('los componentes de marca del bloque B usan solo tokens', () => {
  const ARCHIVOS = [
    'src/components/marca/NotaAgente.tsx',
    'src/components/marca/BurbujaAgente.tsx',
    'src/components/marca/FilaEquipo.tsx',
    'src/components/ui/ContadorPlazo.tsx',
    'src/components/ui/OpcionTarjeta.tsx',
    'src/components/ui/FilaPunteada.tsx',
  ];
  for (const archivo of ARCHIVOS) {
    it(`${archivo}: sin colores fijos ni coral como texto`, () => {
      const fuente = readFileSync(archivo, 'utf8');
      expect(fuente).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
      expect(fuente).not.toMatch(/text-accent|text-live|color:\s*var\(--ui-(accent|ag-)/);
    });
  }

  it('el nombre del agente va en --ui-text con peso 800, no en el color del agente', () => {
    for (const archivo of ['src/components/marca/NotaAgente.tsx', 'src/components/marca/BurbujaAgente.tsx']) {
      const fuente = readFileSync(archivo, 'utf8');
      expect(fuente).toContain('font-extrabold');
      expect(fuente).toContain('text-text');
    }
  });

  it('los personajes de la nota, la burbuja y la fila salen de Personaje.tsx', () => {
    for (const archivo of ARCHIVOS.slice(0, 3)) expect(readFileSync(archivo, 'utf8')).toContain("from './Personaje'");
  });
});

describe('barra del contador de plazo', () => {
  it('el relleno es lo que queda del plazo', () => {
    expect(porcentajeRestante('2026-11-21', '2027-01-20', 30)).toBe(50);
    expect(porcentajeRestante('2026-11-21', '2027-01-20', 60)).toBe(100);
  });
  it('nunca sale de 0 a 100, y sin un plazo válido no hay barra', () => {
    expect(porcentajeRestante('2026-11-21', '2027-01-20', 90)).toBe(100);
    expect(porcentajeRestante('2027-01-20', '2026-11-21', 10)).toBeNull();
    expect(porcentajeRestante('2026-11-21', '2026-11-21', 0)).toBeNull();
  });
});
