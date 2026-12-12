import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JsxEmit, ModuleKind, ScriptTarget, transpileModule } from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { casoEjemplo } from '@/fakes';
import { RespuestasDatos, type Caso } from '@/contracts';
import * as datos from '@/services/vuelos/datos';
import { ErrorApi } from '@/components/clienteApi';

// Exercise component state/effect lifecycles in the repository's Node test environment.
// Playwright covers the corresponding browser rendering and navigation.
const hooks = (() => {
  let slots: unknown[] = [], cursor = 0, dirty = false;
  let pending: (() => void)[] = [];
  return {
    reset() { slots = []; pending = []; },
    begin() { cursor = 0; dirty = false; },
    flush() { const effects = pending; pending = []; effects.forEach(effect => effect()); return dirty; },
    useState<T>(initial: T) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [slots[index] as T, (next: T | ((previous: T) => T)) => {
        const value = typeof next === 'function' ? (next as (previous: T) => T)(slots[index] as T) : next;
        if (!Object.is(slots[index], value)) dirty = true;
        slots[index] = value;
      }] as const;
    },
    useRef<T>(initial: T) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index] as { current: T };
    },
    useEffect(effect: () => void, deps: unknown[]) {
      const index = cursor++, previous = slots[index] as unknown[] | undefined;
      if (!previous || deps.some((value, i) => !Object.is(value, previous[i]))) pending.push(effect);
      slots[index] = deps;
    },
  };
})();
const enviar = vi.fn();
// The app preserves JSX for Next.js. Compile just this component for Node tests,
// leaving the shared Vitest configuration and production imports unchanged.
const source = readFileSync(new URL('../../src/components/vuelo/PreguntasVuelo.tsx', import.meta.url), 'utf8');
const compiled = transpileModule(source, { fileName: 'PreguntasVuelo.tsx', compilerOptions: {
  jsx: JsxEmit.ReactJSX, module: ModuleKind.CommonJS, target: ScriptTarget.ES2022,
} });
const dependencies: Record<string, unknown> = {
  react: hooks, '@/contracts': { RespuestasDatos }, '@/services/vuelos/datos': datos,
  '../clienteApi': { ErrorApi }, './clienteVuelo': { enviarDatosVuelo: enviar },
};
const nativeRequire = createRequire(import.meta.url);
const component = {} as { PreguntasVuelo: (props: { caso: Caso; onRespondido: () => void }) => ReactElement };
new Function('require', 'exports', compiled.outputText)((id: string) => {
  if (id in dependencies) return dependencies[id];
  if (id.startsWith('.')) { const name = id.split('/').pop()!; return { [name]: name }; }
  return nativeRequire(id);
}, component);
const { PreguntasVuelo } = component;

const caso = casoEjemplo({ tipo: 'vuelo', estado: 'recibido', respuestas: {}, vuelo: null, relatoEscrito: null });
const clave = (c: Caso = caso) => `rl:vuelo:preguntas:${c.id}:${c.versionDatos}`;
const respondido = vi.fn();
let storage: Map<string, string>;
let tree: ReactElement;

function render(c: Caso = caso, effects = true) {
  for (let i = 0; i < 20; i++) {
    hooks.begin();
    tree = PreguntasVuelo({ caso: c, onRespondido: respondido });
    if (!effects || !hooks.flush()) return;
  }
  throw new Error('Effects did not settle');
}
function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(child => elements(child));
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...(node.props.children === undefined ? [] : elements(node.props.children as ReactNode))];
}
function control(name: string) {
  const element = elements(tree).find(e => e.type === name);
  expect(element, name).toBeDefined();
  return element!.props;
}
function price(value = 1749) { (control('CampoPrecio').onResponder as (value: number) => void)(value); render(); }
function option(title: string) {
  const element = elements(tree).find(e => e.props.titulo === title);
  expect(element, title).toBeDefined();
  (element!.props.onElegir as () => void)(); render();
}
function back() { (control('Boton').onClick as () => void)(); render(); }
function saved() { return JSON.parse(storage.get(clave())!) as { locales: object; historial: object[] }; }

beforeEach(() => {
  hooks.reset(); storage = new Map(); enviar.mockReset(); respondido.mockReset();
  vi.stubGlobal('window', { localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  } });
});
afterEach(() => vi.unstubAllGlobals());

describe('flight questionnaire drafts', () => {
  it('restores after remount, waits for effects, and preserves both answers through Back', () => {
    render(); price(); option('Más de 4 horas');
    const draft = storage.get(clave());
    hooks.reset(); render(caso, false);
    expect(control('CampoPrecio').inicial).toBeNull();
    expect(storage.get(clave())).toBe(draft);
    render();
    expect(control('BurbujaFlujo').pregunta).toBe('¿Qué causa te dio la aerolínea?');
    expect(saved()).toEqual({ locales: { precioBoleto: 1749, tipoVuelo: 'retraso', minutosRetraso: 300 }, historial: [{}, { precioBoleto: 1749 }] });
    back();
    expect(elements(tree).find(e => e.props.titulo === 'Más de 4 horas')?.props.elegida).toBe(true);
    back(); expect(control('CampoPrecio').inicial).toBe(1749);
  });

  it.each(['{broken', 'null', '[]', '{"locales":{},"historial":[null]}',
    '{"locales":{"precioBoleto":"1749"},"historial":[]}',
    '{"locales":{"fechaVuelo":"2026-02-30"},"historial":[]}',
    '{"locales":{"relato":"private personal text"},"historial":[]}',
  ])('discards corrupt or unrelated data: %s', draft => {
    storage.set(clave(), draft); render();
    expect(control('CampoPrecio').inicial).toBeNull();
    expect(storage.has(clave())).toBe(false);
  });

  it('ignores answers already provided by the case and removes duplicate history', () => {
    storage.set(clave(), JSON.stringify({ locales: { precioBoleto: 1749, tipoVuelo: 'retraso', minutosRetraso: 300 }, historial: [{}, { precioBoleto: 1749 }] }));
    render({ ...caso, respuestas: { precioBoleto: 2000 } });
    expect(saved()).toEqual({ locales: { tipoVuelo: 'retraso', minutosRetraso: 300 }, historial: [{}] });
    expect(control('BurbujaFlujo').pregunta).toBe('¿Qué causa te dio la aerolínea?');
  });

  it('does not restore an election that no longer applies', () => {
    storage.set(clave(), JSON.stringify({ locales: { precioBoleto: 1749, tipoVuelo: 'retraso', minutosRetraso: 300, eleccion: 'reembolso' }, historial: [{}] }));
    render({ ...caso, respuestas: { causa: 'clima' } });
    expect(saved().locales).not.toHaveProperty('eleccion');
  });

  it('uses distinct keys by case and version, even without unmounting', () => {
    render(); price();
    const draft = storage.get(clave());
    const newer = { ...caso, versionDatos: caso.versionDatos + 1 };
    render(newer);
    expect(control('CampoPrecio').inicial).toBeNull();
    expect(storage.get(clave())).toBe(draft);
    expect(storage.has(clave(newer))).toBe(false);
    render({ ...caso, id: 'another-case' });
    expect(control('CampoPrecio').inicial).toBeNull();
  });

  it('removes the draft only after successful submission and does not recreate it', async () => {
    let resolve!: () => void;
    enviar.mockImplementation(() => new Promise<void>(done => { resolve = done; }));
    render(); price(); option('Más de 4 horas'); option('Falla técnica'); option('Mi dinero de vuelta');
    expect(storage.has(clave())).toBe(true);
    resolve(); await Promise.resolve(); render();
    expect(respondido).toHaveBeenCalledOnce();
    expect(storage.has(clave())).toBe(false);
    expect(enviar).toHaveBeenCalledWith(caso.id, { precioBoleto: 1749, tipoVuelo: 'retraso', minutosRetraso: 300, causa: 'tecnica', eleccion: 'reembolso' }, caso.versionDatos);
  });

  it('restores a failed complete submission with a retry action', async () => {
    enviar.mockRejectedValueOnce(new Error('Offline'));
    render(); price(); option('Más de 4 horas'); option('Falla técnica'); option('Mi dinero de vuelta');
    await Promise.resolve(); render();
    expect(storage.has(clave())).toBe(true);
    hooks.reset(); render();
    enviar.mockResolvedValueOnce({ caso });
    (control('Boton').onClick as () => void)();
    await Promise.resolve(); render();
    expect(respondido).toHaveBeenCalledOnce();
    expect(storage.has(clave())).toBe(false);
  });

  it('continues answering and submitting when storage throws', async () => {
    vi.stubGlobal('window', { get localStorage() { throw new Error('Storage disabled'); } });
    enviar.mockResolvedValueOnce({ caso });
    render(); price(); option('Más de 4 horas'); option('Falla técnica'); option('Mi dinero de vuelta');
    await Promise.resolve(); render();
    expect(respondido).toHaveBeenCalledOnce();
  });
});
