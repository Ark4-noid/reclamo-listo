// Corte C1 · comprobaciones estáticas de la marca (docs/spec/v2/03-marca-en-app.md).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Lee una fuente con saltos de línea \n: en Windows, core.autocrlf la deja en disco con CRLF. */
const leer = (ruta: string): string => readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n');

const tokens = leer('src/app/tokens.css');
const globales = leer('src/app/globals.css');

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap(n => {
    const ruta = join(dir, n);
    return statSync(ruta).isDirectory() ? archivos(ruta) : [ruta];
  });
}

/** Valor de una variable dentro del primer bloque que abre con `selector`. */
function valorEn(css: string, selector: string, variable: string): string | undefined {
  const inicio = css.indexOf(selector);
  if (inicio < 0) return undefined;
  const bloque = css.slice(inicio, css.indexOf('}', inicio));
  return new RegExp(`${variable}:\\s*([^;]+);`).exec(bloque)?.[1]?.trim();
}

describe('tokens de color (EV-30)', () => {
  it('claro (marca 2.0): crema #F6F1E7 y tinta #1B1A17', () => {
    expect(valorEn(tokens, ':root, [data-theme="light"]', '--ui-bg')).toBe('#F6F1E7');
    expect(valorEn(tokens, ':root, [data-theme="light"]', '--ui-primary')).toBe('#1B1A17');
  });

  it('oscuro, solo por el sistema: #16130F y #F4EEE3', () => {
    const oscuro = tokens.slice(tokens.indexOf('@media (prefers-color-scheme: dark)'));
    expect(valorEn(oscuro, ':root:not([data-theme="light"])', '--ui-bg')).toBe('#16130F');
    expect(valorEn(oscuro, ':root:not([data-theme="light"])', '--ui-primary')).toBe('#F4EEE3');
  });

  it('no hay tema oscuro por atributo: el oscuro no se elige, sigue al sistema (EV-31)', () => {
    expect(tokens).not.toMatch(/\[data-theme="dark"\]\s*\{/);
    expect(globales).not.toMatch(/data-theme="dark"/);
  });

  it('la hoja de la carta es blanca en los dos modos (EV-32)', () => {
    expect(valorEn(tokens, ':root, [data-theme="light"]', '--ui-paper')).toBe('#FFFFFF');
    const oscuro = tokens.slice(tokens.indexOf('@media (prefers-color-scheme: dark)'));
    expect(valorEn(oscuro, ':root:not([data-theme="light"])', '--ui-paper')).toBe('#FFFFFF');
  });
});

describe('alias de los colores del MVP (solo los del formulario clásico)', () => {
  const alias: Record<string, string> = {
    papel: 'surface', 'tinta-suave': 'muted', borde: 'line', acento: 'primary', 'acento-fuerte': 'primary', 'acento-suave': 'primary-soft',
  };
  for (const [viejo, nuevo] of Object.entries(alias)) {
    it(`--color-${viejo} apunta a --ui-${nuevo}`, () => {
      expect(globales).toContain(`--color-${viejo}: var(--ui-${nuevo});`);
    });
  }

  it('los alias retirados no vuelven (limpieza E5)', () => {
    for (const viejo of ['fondo', 'tinta', 'ambar', 'ambar-suave', 'ambar-borde', 'rojo', 'rojo-suave', 'rojo-borde']) {
      expect(globales).not.toContain(`--color-${viejo}:`);
    }
  });

  it('ni la luz ni el vidrio siguen en los estilos (decisión 9)', () => {
    for (const hoja of [tokens, globales]) expect(hoja).not.toMatch(/--ui-(glow|glass|blur-glass)|rl-(glow|stage|glass)\b|backdrop-filter/);
  });

  it('los alias van en @theme inline, para que data-theme="light" los cambie dentro de un contenedor', () => {
    expect(globales).toMatch(/@theme inline\s*\{[\s\S]*--color-papel: var\(--ui-surface\)/);
  });
});

describe('sin blancos escritos a mano (EV-35)', () => {
  it('escanea todo src sin procesos externos ni blancos escritos a mano', () => {
    const usos = archivos('src')
      .filter(f => /\.(tsx?|css)$/.test(f))
      .flatMap(f =>
        leer(f)
          .split('\n')
          .map((l, i) => ({ f, i: i + 1, l }))
          .filter(({ l }) => /\b(text-white|bg-white)\b/.test(l)),
      )
      .map(({ f, i }) => `${f}:${i}`);
    expect(usos).toEqual([]);
  }, 30_000); // Shared machines: bound filesystem work explicitly, without a subprocess timeout.
});

describe('sin colores fijos en los estilos de marca', () => {
  const hojas = archivos('src').filter(f => f.endsWith('.css') && !f.endsWith('tokens.css'));

  it('ningún var(--ui-*) lleva un color de respaldo escrito a mano', () => {
    const usos = hojas.filter(f => /var\(--ui-[a-z0-9-]+,\s*#/i.test(leer(f)));
    expect(usos).toEqual([]);
  });

  it('el anillo de «Aprobar y enviar» sale de --ui-accent, no de un rgb fijo', () => {
    for (const f of hojas) expect(leer(f), f).not.toMatch(/rgb\(255 122 89/);
    expect(globales).toMatch(/\.rl-btn--aprobar \{[^}]*color-mix\(in srgb, var\(--ui-accent\) 30%, transparent\)/);
  });

  it('el resaltado mark usa el ámbar de los tokens y conserva el color del texto', () => {
    expect(globales).toMatch(/mark, \.rl-mark \{[^}]*var\(--ui-primary-soft\)[^}]*color: inherit/);
  });

  it('el radio de 28 px de las tarjetas protagonistas es un token', () => {
    expect(tokens).toMatch(/--ui-radius-protagonista:\s*28px;/);
    expect(globales).toContain('--radius-protagonista: var(--ui-radius-protagonista);');
  });
});

describe('favicon (EV-36)', () => {
  it('public/icono.svg es el ticket de la marca en tinta sobre coral', () => {
    const icono = leer('public/icono.svg');
    expect(icono).toContain('fill="#FF7A59"');
    expect(icono).toContain('fill="#1B1A17"');
  });
});

describe('personajes del equipo (marca 2.0)', () => {
  const personajes = leer('src/components/marca/Personaje.tsx');
  const agentes = ['coordinador', 'escucha', 'lector', 'derechos', 'detective', 'redactor', 'revisor'];
  for (const agente of agentes) {
    it(`${agente} tiene dibujo, color y tinte en los dos modos`, () => {
      expect(personajes).toMatch(new RegExp(`\\n  ${agente}:\\n    '<`));
      expect(valorEn(tokens, ':root, [data-theme="light"]', `--ui-ag-${agente}`)).toMatch(/^#/);
      expect(valorEn(tokens, ':root, [data-theme="light"]', `--ui-ag-${agente}-bg`)).toMatch(/^#/);
      const oscuro = tokens.slice(tokens.indexOf('@media (prefers-color-scheme: dark)'));
      expect(valorEn(oscuro, ':root:not([data-theme="light"])', `--ui-ag-${agente}-bg`)).toMatch(/^#/);
    });
  }
  it('el personaje es decorativo: el nombre va en texto al lado', () => {
    expect(personajes).toContain('aria-hidden');
  });
  it('cada personaje lleva su propia fase y su propio ciclo: no se mueven al unísono ni dependen del azar', () => {
    const estilos = leer('src/app/globals.css');
    const fases = agentes.map(agente => {
      const regla = estilos.match(new RegExp(`\\.rl-pj\\[data-personaje="${agente}"\\] \\{([^}]+)\\}`))?.[1] ?? '';
      return ['--pj-fase', '--pj-ojos', '--pj-aire'].map(v => regla.match(new RegExp(`${v}: ([^;]+);`))?.[1]);
    });
    for (const [fase, ojos, aire] of fases) expect([fase, ojos, aire].every(Boolean)).toBe(true);
    for (const i of [0, 1, 2]) expect(new Set(fases.map(f => f[i])).size, 'valores distintos por personaje').toBe(agentes.length);
    expect(personajes).not.toMatch(/Math\.random|Date\.now/);
  });
  it('con movimiento reducido los personajes quedan quietos: ni parpadeo, ni respiración, ni saludo', () => {
    const estilos = leer('src/app/globals.css');
    const reducido = estilos.slice(estilos.indexOf('.rl-pj .eye, .rl-pj .pj-cuerpo'));
    expect(reducido).toMatch(/^\.rl-pj \.eye, \.rl-pj \.pj-cuerpo, \.is-working \.rl-pj, \.rl-pj--flota \{ animation: none; \}/);
    expect(estilos.slice(0, estilos.indexOf(reducido)).trimEnd().endsWith('@media (prefers-reduced-motion: reduce) {')).toBe(true);
  });
});
