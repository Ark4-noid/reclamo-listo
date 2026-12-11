import type { BrowserContext } from '@playwright/test';

/** Raw JavaScript avoids tsx helpers leaking into the browser's isolated execution. */
export async function protectRecording(context: BrowserContext): Promise<void> {
  await context.addInitScript({ content: String.raw`(() => {
    const start = () => {
      const style = document.createElement('style');
      style.dataset.videoPrivacy = 'true';
      style.textContent = 'input[type="email"]{-webkit-text-security:disc!important}';
      document.head.append(style);
      const overlay = document.createElement('div');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
      document.documentElement.append(overlay);
      const pattern = /[\w.+%-]+@[\w.-]+\.[a-z]{2,}|https?:\/\/[^\s]+\/(?:caso|suscripcion)\/[\w-]+/gi;
      const paint = () => {
        const masks = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (overlay.contains(node) || node.parentElement?.closest('script,style,textarea')) continue;
          for (const match of (node.textContent ?? '').matchAll(pattern)) {
            const range = document.createRange();
            range.setStart(node, match.index);
            range.setEnd(node, match.index + match[0].length);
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
