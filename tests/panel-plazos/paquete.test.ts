// Reglas del paquete «Plazos del consumidor» (https://deska.dev/docs/panel-manifest, panel-mcp y
// panel-sandbox, leídas el 11-12-2026). Un paquete con permiso `agent` no puede declarar red y
// esa regla queda fijada para su id: por eso es un paquete aparte de «Mis reclamos».
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CARPETA_PLAZOS } from './apoyo/cargar';
import { erroresDeEsquema, type Nodo } from './apoyo/esquema';

const TIPOS_PERMITIDOS = ['html', 'js', 'mjs', 'css', 'json', 'svg', 'png', 'jpg', 'jpeg', 'webp'];
const CAMPOS_CONOCIDOS = ['schema', 'id', 'name', 'version', 'description', 'author', 'icon', 'color', 'category', 'permissions', 'sdk', 'agent', 'contributes'];
const PROHIBIDOS_CON_AGENT = ['network', 'embeds', 'signedInEmbeds', 'account'];
const ARCHIVOS_REQUERIDOS = ['panel.json', 'index.html', 'app.js', 'app.css', 'acciones.js', 'nucleo.js', 'icon.svg'];
const TEXTO_PLANO = /^[^\n\r​-‏‪-‮⁦-⁩]+$/;

function archivos(carpeta: string, base = ''): string[] {
  return readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    const relativa = base ? `${base}/${nombre}` : nombre;
    return statSync(ruta).isDirectory() ? archivos(ruta, relativa) : [relativa];
  });
}

const leer = (nombre: string) => readFileSync(join(CARPETA_PLAZOS, nombre), 'utf8');
type Accion = { name: string; description: string; kind: string; input: Nodo; output?: Nodo };
const manifiesto = JSON.parse(leer('panel.json')) as Record<string, unknown> & {
  id: string;
  permissions: string[];
  agent: { summary: string; actions: Accion[] };
  contributes: { panel: { entry: string; scope: string; size: { width: number; height: number } } };
};

describe('panel.json', () => {
  it('id fijo y distinto de «Mis reclamos»', () => {
    expect(manifiesto.id).toBe('reclamo-listo-plazos');
    expect(manifiesto.id).not.toBe('reclamo-listo');
    expect(manifiesto.name).toBe('Plazos del consumidor');
    expect(manifiesto.author).toBe('Shinsekai');
  });

  it('solo trae campos que Deska conoce y cumple sus formatos', () => {
    for (const campo of Object.keys(manifiesto)) expect(CAMPOS_CONOCIDOS, campo).toContain(campo);
    expect(manifiesto.schema).toBe(1);
    expect(manifiesto.id).toMatch(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/);
    expect(manifiesto.id).not.toMatch(/^(dev-|deska-)/);
    expect(manifiesto.version).toMatch(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
    expect(String(manifiesto.name).length).toBeLessThanOrEqual(40);
    expect(String(manifiesto.author).length).toBeLessThanOrEqual(40);
    expect(String(manifiesto.description).length).toBeLessThanOrEqual(140);
    expect(String(manifiesto.description)).toMatch(TEXTO_PLANO);
    expect(['productivity', 'media', 'dev', 'ambient', 'other']).toContain(manifiesto.category);
    for (const texto of [manifiesto.name, manifiesto.author]) expect(String(texto)).not.toMatch(/\bdex\b|\bdeska/i);
  });

  it('variante de agente: permiso «agent» y nada de red ni de lo que Deska prohíbe con él', () => {
    expect(manifiesto.permissions).toEqual(['agent']);
    for (const campo of PROHIBIDOS_CON_AGENT) expect(manifiesto).not.toHaveProperty(campo);
    expect(manifiesto.permissions).not.toContain('open-url');
    expect(manifiesto.permissions).not.toContain('account');
    // panel-mcp: las acciones piden sdk 4 o más; `agent.summary` pide sdk 8 o más (Deska rechaza el paquete si no).
    expect(Number(manifiesto.sdk)).toBeGreaterThanOrEqual(4);
    if ('summary' in manifiesto.agent) expect(Number(manifiesto.sdk)).toBeGreaterThanOrEqual(8);
  });

  it('las acciones cumplen las reglas de Deska', () => {
    const { summary, actions } = manifiesto.agent;
    expect(Object.keys(manifiesto.agent).sort()).toEqual(['actions', 'summary']);
    expect(summary.trim().length).toBeGreaterThanOrEqual(1);
    expect(summary.length).toBeLessThanOrEqual(200);
    expect(summary).toMatch(TEXTO_PLANO);
    expect(actions.length).toBeGreaterThanOrEqual(1);
    expect(actions.length).toBeLessThanOrEqual(16);
    expect(new Set(actions.map(a => a.name)).size).toBe(actions.length);
    for (const a of actions) {
      expect(Object.keys(a).every(k => ['name', 'description', 'kind', 'input', 'output'].includes(k)), a.name).toBe(true);
      expect(a.name).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
      expect(`${manifiesto.id.replaceAll('-', '_')}__${a.name}`.length).toBeLessThanOrEqual(64);
      expect(a.description.length).toBeGreaterThanOrEqual(1);
      expect(a.description.length).toBeLessThanOrEqual(300);
      expect(a.description).toMatch(TEXTO_PLANO);
      expect(['read', 'write']).toContain(a.kind);
      expect(a.input.type).toBe('object');
      expect(erroresDeEsquema(a.input), `${a.name}.input`).toEqual([]);
      if (a.kind === 'read') {
        expect(a.output?.type).toBe('object');
        expect(erroresDeEsquema(a.output as Nodo), `${a.name}.output`).toEqual([]);
      } else expect(a).not.toHaveProperty('output');
    }
  });

  it('publica calcular_plazos y armar_borrador_reclamo; vuelos no, mientras no exista su núcleo', () => {
    const nombres = manifiesto.agent.actions.map(a => a.name).sort();
    expect(nombres).toEqual(['armar_borrador_reclamo', 'calcular_plazos']);
    expect(existsSync(join(CARPETA_PLAZOS, '..', '..', 'src', 'services', 'vuelos'))).toBe(false);
  });

  it('el panel abre en un tamaño admitido', () => {
    const { entry, scope, size } = manifiesto.contributes.panel;
    expect(entry).toBe('index.html');
    expect(['workspace', 'global']).toContain(scope);
    for (const lado of [size.width, size.height]) {
      expect(Number.isInteger(lado)).toBe(true);
      expect(lado).toBeGreaterThanOrEqual(120);
      expect(lado).toBeLessThanOrEqual(4000);
    }
  });
});

describe('carpeta del panel', () => {
  const lista = archivos(CARPETA_PLAZOS);

  it('trae los archivos requeridos y solo tipos que Deska admite', () => {
    for (const archivo of ARCHIVOS_REQUERIDOS) expect(lista, archivo).toContain(archivo);
    for (const archivo of lista) expect(TIPOS_PERMITIDOS, archivo).toContain(archivo.split('.').pop());
  });

  it('pesa poco: código y páginas muy por debajo del límite', () => {
    const codigo = lista.filter(f => !f.startsWith('screenshots/'));
    const total = codigo.reduce((s, f) => s + statSync(join(CARPETA_PLAZOS, f)).size, 0);
    expect(total).toBeLessThan(200 * 1024);
  });

  it('trae entre 1 y 5 capturas de menos de 2 MB', () => {
    const capturas = lista.filter((archivo) => archivo.startsWith('screenshots/'));
    expect(capturas.length).toBeGreaterThanOrEqual(1);
    expect(capturas.length).toBeLessThanOrEqual(5);
    for (const captura of capturas) expect(statSync(join(CARPETA_PLAZOS, captura)).size).toBeLessThanOrEqual(2 * 1024 * 1024);
  });

  it('carga el SDK de Deska antes que app.js y nada de otro sitio', () => {
    const html = leer('index.html');
    const sdk = html.indexOf('<script src="/__deska/sdk.js"></script>');
    const app = html.indexOf('src="app.js"');
    expect(sdk).toBeGreaterThan(-1);
    expect(app).toBeGreaterThan(sdk);
    expect(html).not.toMatch(/(src|href)="https?:/);
    expect(html).toContain('Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.');
  });

  it('sin red: el código no hace peticiones ni usa lo que el sandbox prohíbe', () => {
    for (const archivo of lista.filter(f => f.endsWith('.js'))) {
      const codigo = leer(archivo);
      expect(codigo, archivo).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|EventSource|navigator\.sendBeacon|import\(\s*['"]https?:/);
      expect(codigo, archivo).not.toMatch(/localStorage|sessionStorage|document\.cookie|indexedDB|\beval\(|new Function|innerHTML|window\.open|\balert\(|\bconfirm\(/);
      expect(codigo, archivo).not.toMatch(/^\s*import .* from ['"](?!\.\/)/m);
    }
  });

  it('registra el oyente de acciones antes de deska.ready()', () => {
    const app = leer('app.js');
    const oyente = app.indexOf("deska.on('agent.action'");
    expect(oyente).toBeGreaterThan(-1);
    expect(app.indexOf('await deska.ready()')).toBeGreaterThan(oyente);
    expect(app).toContain('deska.agent.respond(callId');
    expect(app).toContain("'connector'");
  });

  it('no trae secretos, correos ni ids de casos', () => {
    for (const archivo of lista.filter((nombre) => !nombre.startsWith('screenshots/'))) {
      const texto = leer(archivo);
      expect(texto, archivo).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
      expect(texto, archivo).not.toMatch(/(api[_-]?key|token|secret|password|bearer)\s*[:=]/i);
      expect(texto, archivo).not.toMatch(/\/caso\/[A-Za-z0-9_-]{21}/);
    }
  });

  it('textos: nunca «abogado IA» ni que presentamos la queja ante la autoridad', () => {
    for (const archivo of lista.filter((nombre) => !nombre.startsWith('screenshots/'))) {
      expect(leer(archivo), archivo).not.toMatch(/abogado IA|presentamos tu (queja|reclamo)/i);
    }
  });
});

describe('contraste AA en los temas claro y oscuro (revisión #66, hallazgo 3)', () => {
  // Colores del Deska simulado que produce las capturas (tests/panel/apoyo/sdk-simulado.js).
  const sdk = readFileSync(join(CARPETA_PLAZOS, '..', '..', 'tests', 'panel', 'apoyo', 'sdk-simulado.js'), 'utf8');
  const tema = (nombre: 'dark' | 'light'): Record<string, string> => {
    const bloque = new RegExp(`${nombre}: \\{([\\s\\S]*?)\\}`).exec(sdk)?.[1] ?? '';
    return Object.fromEntries([...bloque.matchAll(/'(--deska-[a-z-]+)': '([^']+)'/g)].map(m => [m[1], m[2]]));
  };
  const luz = (rgb: string) => {
    const [r = 0, g = 0, b = 0] = (rgb.match(/\d+/g) ?? []).map(Number).map(c => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contraste = (a: string, b: string) => {
    const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p) as [number, number];
    return (x + 0.05) / (y + 0.05);
  };

  it('ningún texto usa el token terciario', () => {
    expect(leer('app.css')).not.toMatch(/(^|[^-])color:\s*var\(--deska-text-tertiary\)/m);
  });

  it.each(['dark', 'light'] as const)('texto y texto secundario llegan a 4,5:1 sobre fondo y superficie (%s)', nombre => {
    const t = tema(nombre);
    for (const texto of ['--deska-text', '--deska-text-secondary']) {
      for (const fondo of ['--deska-bg', '--deska-surface']) {
        expect(contraste(t[texto] as string, t[fondo] as string), `${texto} sobre ${fondo}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
