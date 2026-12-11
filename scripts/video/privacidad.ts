import type { BrowserContext } from '@playwright/test';
import { DIRECTORIO } from '../../src/legal/directorio';

/**
 * Store domains whose addresses are public customer-service channels (src/legal/directorio.ts).
 * The Detective's finding (for example the store's support address next to its official source) is the
 * proof that the agent worked, so it stays visible. Every other address is covered.
 */
export const DOMINIOS_PUBLICOS: readonly string[] = [...new Set(DIRECTORIO.flatMap(tienda => tienda.dominios))];

/**
 * Masking rules as raw JavaScript: the same source runs in the browser (init script) and in the tests.
 * Raw JavaScript avoids tsx helpers leaking into the browser's isolated execution.
 *
 * tramosPrivados(texto, publicos, privados) → [{ inicio, largo }] for:
 * - any e-mail address listed in `privados` (the person and the demo recipient), always;
 * - any other e-mail address whose domain is not a store domain in `publicos` (or a subdomain of one);
 * - private links to a case or a subscription.
 */
export const REGLAS_PRIVACIDAD = String.raw`function tramosPrivados(texto, publicos, privados) {
  const tramos = [];
  const correo = /[\w.+%-]+@([\w-]+(?:\.[\w-]+)*\.[a-z]{2,})/gi;
  for (const m of texto.matchAll(correo)) {
    const direccion = m[0].toLowerCase();
    const dominio = m[1].toLowerCase();
    const esPrivado = privados.includes(direccion);
    const esTienda = publicos.some(d => dominio === d || dominio.endsWith('.' + d));
    if (esPrivado || !esTienda) tramos.push({ inicio: m.index, largo: m[0].length });
  }
  const enlace = /https?:\/\/[^\s]+\/(?:caso|suscripcion)\/[\w-]+/gi;
  for (const m of texto.matchAll(enlace)) tramos.push({ inicio: m.index, largo: m[0].length });
  return tramos;
}`;

export type OpcionesPrivacidad = {
  /** Addresses of people (the demo person and the demo recipients): always covered. */
  privados: readonly string[];
};

/** Lower-case, de-duplicated list of the people's addresses. Empty values are dropped. */
export function correosPrivados(...listas: ReadonlyArray<string | undefined | readonly string[]>): string[] {
  const todos = listas.flatMap(x => (x === undefined ? [] : typeof x === 'string' ? [x] : [...x]));
  return [...new Set(todos.map(c => c.trim().toLowerCase()).filter(Boolean))];
}

export async function protectRecording(context: BrowserContext, opciones: OpcionesPrivacidad): Promise<void> {
  const publicos = JSON.stringify(DOMINIOS_PUBLICOS);
  const privados = JSON.stringify(opciones.privados.map(c => c.toLowerCase()));
  await context.addInitScript({ content: String.raw`(() => {
    ${REGLAS_PRIVACIDAD}
    const PUBLICOS = ${publicos};
    const PRIVADOS = ${privados};
    const start = () => {
      const style = document.createElement('style');
      style.dataset.videoPrivacy = 'true';
      style.textContent = 'input[type="email"]{-webkit-text-security:disc!important}';
      document.head.append(style);
      const overlay = document.createElement('div');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
      document.documentElement.append(overlay);
      const paint = () => {
        const masks = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (overlay.contains(node) || node.parentElement?.closest('script,style,textarea')) continue;
          for (const tramo of tramosPrivados(node.textContent ?? '', PUBLICOS, PRIVADOS)) {
            const range = document.createRange();
            range.setStart(node, tramo.inicio);
            range.setEnd(node, tramo.inicio + tramo.largo);
            for (const rect of range.getClientRects()) {
              if (rect.bottom < 0 || rect.top > innerHeight || rect.width === 0) continue;
              const mask = document.createElement('div');
              mask.style.cssText = 'position:fixed;left:' + (rect.left - 1) + 'px;top:' + (rect.top - 1) + 'px;width:' + (rect.width + 2) + 'px;height:' + (rect.height + 2) + 'px;background:#13201f;border-radius:2px';
              masks.push(mask);
            }
          }
        }
        overlay.replaceChildren(...masks);
      };
      // Mutation observers run before the next paint; scrolling updates the same masks.
      new MutationObserver(paint).observe(document.body, { subtree: true, childList: true, characterData: true });
      addEventListener('scroll', paint, true);
      addEventListener('resize', paint);
      document.fonts.ready.then(paint).catch(() => undefined);
      paint();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  })();` });
}
