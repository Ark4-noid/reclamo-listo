// Contrato del montaje del video (scripts/video): el guion, tomas.json, las anclas y las animaciones dicen lo mismo.
// El render y el montaje corren en Python fuera de la CI; esta prueba evita que un cambio en el guion o en
// tomas.json deje un bloque sin pieza o una animación sin su página.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = join(__dirname, '..', '..');
const VIDEO = join(RAIZ, 'scripts', 'video');

type Bloque = { id: string; inicio: number; fin: number; voz: string };
type Pieza = { archivo?: string; encaje?: string; fondo?: string; camara?: { t: number; x: number; y: number; w: number }[] };
type Conf = { animacion?: string; piezas?: Pieza[]; huecos?: Record<string, unknown> };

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
const PAGINAS: Record<string, string> = { B: 'b-promesa', C2: 'c2-agentes', C3: 'c3-ley', D: 'd-por-dentro', E: 'e-cinco-caminos', G: 'g-como-lo-hicimos' };
const DURACIONES: Record<string, number> = { B: 5, C2: 20, C3: 7, D: 20, E: 14, G: 8 };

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

  it('las animaciones tienen página y duran lo que dice el guion', () => {
    for (const [id, pagina] of Object.entries(PAGINAS)) {
      // B, D, E y G son el bloque entero; C2 y C3 son el fondo de la toma del teléfono
      const fondos = (conf(id).piezas ?? []).map(p => p.fondo);
      expect(conf(id).animacion === id || fondos.includes(id)).toBe(true);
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

  it('C2 conserva la forma que lee el grabador y C3 acerca la cámara dentro del cuadro', () => {
    const c2 = en(conf('C2').piezas ?? [], 0);
    expect(c2.archivo).toBe('c2.mp4');
    expect(c2.encaje).toBe('telefono');
    const c3 = en(conf('C3').piezas ?? [], 0);
    const claves = c3.camara ?? [];
    // con fondo, la cámara se mueve solo sobre la mitad del teléfono (780 × 1080); sin fondo, sobre el cuadro entero
    const lienzo = c3.fondo ? 780 : 1920;
    expect(claves.length).toBeGreaterThanOrEqual(2);
    for (const k of claves) {
      expect(k.w).toBeGreaterThan(0);
      expect(k.x).toBeGreaterThanOrEqual(0);
      expect(k.y).toBeGreaterThanOrEqual(0);
      expect(k.x + k.w).toBeLessThanOrEqual(lienzo);
      expect(k.y + (k.w * 1080) / lienzo).toBeLessThanOrEqual(1080);
    }
  });

  it('la tarjeta de C3 cita el artículo principal del caso de demostración con su resumen y su fuente', () => {
    const caso = JSON.parse(readFileSync(join(RAIZ, 'demo', 'mx', 'caso-esperado.json'), 'utf8')) as {
      derecho: { normaPrincipal: string };
      normas: { id: string; cita: string; resumen: string; fuenteUrl: string }[];
    };
    const norma = caso.normas.find(n => n.id === caso.derecho.normaPrincipal);
    if (!norma) throw new Error('el caso no tiene su norma principal');
    const html = readFileSync(join(VIDEO, 'animaciones', 'c3-ley.html'), 'utf8');
    const numero = /artículo (\d+)/.exec(norma.cita)?.[1] ?? '';
    expect(html).toContain(`Artículo ${numero}`);
    expect(html).toContain(norma.resumen);
    expect(html).toContain(new URL(norma.fuenteUrl).hostname.replace(/^www\./, ''));
  });

  it('las cifras de la metodología son las del último cálculo', () => {
    const c = JSON.parse(readFileSync(join(RAIZ, 'docs', 'cifras-repositorio.json'), 'utf8')) as {
      calculado: string; commits_main: number; prs_fusionados: number; pruebas: { pasan: number };
    };
    const md = readFileSync(join(RAIZ, 'docs', 'metodologia.md'), 'utf8');
    const linea = /<!-- cifras:inicio -->\r?\n(.*?)\r?\n<!-- cifras:fin -->/.exec(md)?.[1] ?? '';
    const miles = (n: number) => n.toLocaleString('en-US');
    expect(linea).toContain(`${miles(c.commits_main)} commits en \`main\``);
    expect(linea).toContain(`${miles(c.prs_fusionados)} pull requests fusionados`);
    expect(linea).toContain(`${miles(c.pruebas.pasan)} pruebas automáticas`);
    expect(Number.isNaN(Date.parse(c.calculado))).toBe(false);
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
