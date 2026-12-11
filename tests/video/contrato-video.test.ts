// Contrato del montaje del video (scripts/video): el guion, tomas.json, las anclas y las animaciones dicen lo mismo.
// El render y el montaje corren en Python fuera de la CI; esta prueba evita que un cambio en el guion o en
// tomas.json deje un bloque sin pieza o una animación sin su página.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = join(__dirname, '..', '..');
const VIDEO = join(RAIZ, 'scripts', 'video');

type Bloque = { id: string; inicio: number; fin: number; voz: string };
type Conf = { animacion?: string; piezas?: unknown[]; huecos?: Record<string, unknown> };

/** El elemento i del arreglo, o falla la prueba. */
function en<T>(xs: readonly T[], i: number): T {
  const x = xs[i];
  if (x === undefined) throw new Error(`no hay elemento ${i}`);
  return x;
}

function conf(id: string): Conf {
  const c = tomas.bloques[id];
  if (!c) throw new Error(`falta el bloque ${id} en tomas.json`);
  return c;
}

function segundos(mmss: string): number {
  const [m = 0, s = 0] = mmss.split(':').map(Number);
  return m * 60 + s;
}

/** Misma lectura que scripts/video/guion.py: tabla de la sección 3 de docs/video/guion.md. */
function bloquesDelGuion(): Bloque[] {
  const md = readFileSync(join(RAIZ, 'docs', 'video', 'guion.md'), 'utf8');
  const fila = /^\|\s*(\d+:\d\d)[–-](\d+:\d\d)\s*\|\s*\*\*([A-Z]\d?)\s*·\s*[^*]+\*\*\s*\|(.*)\|(.*)\|\s*$/;
  return md.split('\n').flatMap(linea => {
    const m = fila.exec(linea);
    if (!m) return [];
    const [, ini = '', fin = '', id = '', , celdaVoz = ''] = m;
    const voz = [...celdaVoz.replace(/\[[^\]]*\]/g, '').matchAll(/«([^»]*)»/g)].map(x => (x[1] ?? '').trim()).join(' ');
    return [{ id, inicio: segundos(ini), fin: segundos(fin), voz }];
  });
}

const tomas = JSON.parse(readFileSync(join(VIDEO, 'tomas.json'), 'utf8')) as {
  bloques: Record<string, Conf>;
};
const anclas = JSON.parse(readFileSync(join(VIDEO, 'anclas.json'), 'utf8')) as Record<string, Record<string, { palabra: string }>>;
const PAGINAS: Record<string, string> = { B: 'b-promesa', D: 'd-por-dentro', E: 'e-cinco-caminos', G: 'g-como-lo-hicimos' };
const DURACIONES: Record<string, number> = { B: 5, D: 20, E: 14, G: 8 };

describe('contrato del video', () => {
  const bloques = bloquesDelGuion();

  it('el guion es continuo y dura como máximo 1:58', () => {
    expect(bloques.length).toBeGreaterThanOrEqual(10);
    expect(en(bloques, 0).inicio).toBe(0);
    for (let i = 1; i < bloques.length; i++) expect(en(bloques, i).inicio).toBe(en(bloques, i - 1).fin);
    expect(en(bloques, bloques.length - 1).fin).toBeLessThanOrEqual(118);
  });

  it('cada bloque del guion tiene su pieza en tomas.json', () => {
    for (const b of bloques) {
      const c = conf(b.id);
      expect(Boolean(c.animacion) || (c.piezas?.length ?? 0) > 0).toBe(true);
    }
  });

  it('las animaciones B, D, E y G tienen página y duran lo que dice el guion', () => {
    for (const [id, pagina] of Object.entries(PAGINAS)) {
      expect(conf(id).animacion).toBe(id);
      const html = readFileSync(join(VIDEO, 'animaciones', `${pagina}.html`), 'utf8');
      expect(html).toContain(`RL.registrar({ id: '${id}', dur: ${DURACIONES[id]}`);
      const b = bloques.find(x => x.id === id);
      expect(b && b.fin - b.inicio).toBe(DURACIONES[id]);
    }
  });

  it('cada ancla apunta a una palabra que la voz del bloque dice', () => {
    const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    for (const [id, claves] of Object.entries(anclas)) {
      if (id.startsWith('_')) continue;
      const palabras = new Set((bloques.find(b => b.id === id)?.voz ?? '').split(/\s+/).map(norm));
      for (const [clave, a] of Object.entries(claves)) {
        expect(palabras.has(norm(a.palabra)), `${id}.${clave}: «${a.palabra}» no está en la voz`).toBe(true);
      }
    }
  });

  it('los huecos de E son los cinco caminos de la animación', () => {
    const html = readFileSync(join(VIDEO, 'animaciones', 'e-cinco-caminos.html'), 'utf8');
    const huecos = Object.keys(conf('E').huecos ?? {});
    for (const id of huecos) expect(html).toContain(`id: '${id}'`);
    expect(huecos).toHaveLength(5);
  });

  it('los textos en pantalla no dicen «abogado» ni «presentamos tu queja»', () => {
    for (const pagina of [...Object.values(PAGINAS), 'capa', 'tarjeta']) {
      const html = readFileSync(join(VIDEO, 'animaciones', `${pagina}.html`), 'utf8').toLowerCase();
      expect(html).not.toContain('abogad');
      expect(html).not.toContain('presentamos tu queja');
    }
    expect(existsSync(join(VIDEO, 'animaciones', 'comun.js'))).toBe(true);
  });
});
