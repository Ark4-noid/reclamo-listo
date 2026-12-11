// Motor común de las animaciones del video (método copiado del motor de los videos de divulgación).
//
// Contrato con scripts/video/render.py:
// - Cada animación llama a RL.registrar({ id, dur, render(t), huecos?(t) }).
// - window.__frame(t) dibuja el cuadro del instante t (en segundos) y devuelve el registro de QA:
//   la caja de cada elemento con data-qa visible (alfa > 0,05), su tamaño de letra efectivo, su texto si lleva
//   data-qa-valor y,
//   si la animación los tiene, los huecos donde el montaje pone después una toma real.
// - La imagen es una función pura de t y de window.ANIM_T (tiempos que inyecta render.py a partir de
//   la alineación de la voz). No hay Date.now(), azar ni temporizadores.
// - window.__ready pasa a true cuando las fuentes están cargadas.
(function () {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const E = {
    lineal: (p) => p,
    out: (p) => 1 - Math.pow(1 - p, 3),
    inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    outBack: (p) => {
      const c1 = 1.3;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
    },
  };
  /** Avance 0 → 1 entre a y a + d, con su curva. */
  const prog = (t, a, d, curva = E.out) => curva(clamp((t - a) / Math.max(d, 1e-6)));
  /** Visible entre a y b, con entrada y salida suaves. */
  const ventana = (t, a, b, entra = 0.3, sale = 0.3) =>
    Math.min(prog(t, a, entra, E.lineal), 1 - prog(t, b - sale, sale, E.lineal));

  /** Tiempos de la animación: los valores por defecto, reemplazados por los que inyecta render.py. */
  const tiempos = (defecto) => Object.assign({}, defecto, window.ANIM_T || {});

  /** Un ícono de lucide (window.ICONOS) como SVG en línea. */
  function icono(nombre, tam = 24, color = 'currentColor', trazo = 2) {
    const cuerpo = (window.ICONOS || {})[nombre];
    if (!cuerpo) throw new Error('falta el ícono ' + nombre);
    return (
      '<svg class="icono" viewBox="0 0 24 24" width="' + tam + '" height="' + tam + '" fill="none" stroke="' + color +
      '" stroke-width="' + trazo + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + cuerpo + '</svg>'
    );
  }

  /** El símbolo de la marca (mismo trazado que src/components/marca/Simbolo.tsx). */
  const TICKET = 'M8 12a7 7 0 0 1 7-7h18a7 7 0 0 1 7 7V41l-4 3l-4-3l-4 3l-4-3l-4 3l-4-3l-4 3l-4-3Z';
  const VISTO = 'M16 24.5l5.5 5.5L32 18.5';

  function alfaEfectiva(el) {
    let a = 1;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') return 0;
      a *= parseFloat(cs.opacity);
    }
    return a;
  }

  const r1 = (v) => Math.round(v * 10) / 10;

  function cajas() {
    const out = [];
    document.querySelectorAll('[data-qa]').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      const a = alfaEfectiva(el);
      if (a < 0.05) return;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const escala = el.offsetHeight > 0 ? r.height / el.offsetHeight : 1;
      out.push({
        id: el.dataset.qa,
        g: el.dataset.qaGrupo || el.dataset.qa,
        texto: el.dataset.qaForma === undefined,
        x: r1(r.left), y: r1(r.top), w: r1(r.width), h: r1(r.height),
        a: Math.round(a * 100) / 100,
        fs: r1(fs * escala),
        // data-qa-valor: el texto exacto que se dibuja (qa.py lo compara con su fuente, p. ej. las cifras de G)
        ...(el.dataset.qaValor !== undefined ? { valor: el.textContent } : {}),
      });
    });
    return out;
  }

  let ANIM = null;
  function registrar(anim) {
    ANIM = anim;
    window.ANIM_DUR = anim.dur;
  }

  window.__ready = false;
  window.__frame = (t) => {
    const t0 = performance.now();
    ANIM.render(t);
    return {
      id: ANIM.id,
      t: t,
      cajas: cajas(),
      huecos: ANIM.huecos ? ANIM.huecos(t) : [],
      ms: Math.round(performance.now() - t0),
    };
  };

  const FUENTES = [
    '800 40px "Bricolage Grotesque"',
    '400 40px "Atkinson Hyperlegible Next"',
    '700 40px "Atkinson Hyperlegible Next"',
    '400 40px "Atkinson Hyperlegible Mono"',
    '400 40px "Source Serif 4"',
  ];
  Promise.all(FUENTES.map((f) => document.fonts.load(f)))
    .then(() => document.fonts.ready)
    .then(() => {
      if (ANIM) ANIM.render(0);
      window.__ready = true;
    });

  window.RL = { clamp, lerp, E, prog, ventana, tiempos, icono, registrar, TICKET, VISTO };
})();
