// Motor común de las animaciones del video (método copiado del motor de los videos de divulgación).
//
// Contrato con scripts/video/render.py:
// - Cada animación llama a RL.registrar({ id, dur, render(t), huecos?(t) }).
// - window.__frame(t) dibuja el cuadro del instante t (en segundos), espera a que las imágenes que cambió estén
//   decodificadas (las tomas de la app van cuadro a cuadro dentro del teléfono) y devuelve el registro de QA:
//   la caja de cada elemento con data-qa visible (alfa > 0,05), su tamaño de letra efectivo, su texto si lleva
//   data-qa-valor, la caja de la pantalla del teléfono si la hay y, si la animación los tiene, los huecos donde el
//   montaje pone después una toma real.
// - La imagen es una función pura de t, de window.ANIM_T (tiempos anclados a la voz), de window.TOMAS (cuadros de las
//   tomas reales) y de window.ACTIVOS (la seda de luz, el ticket 3D y los objetos de papel). No hay Date.now(), azar
//   ni temporizadores: lo «aleatorio» de la falla sale de un hash del número de cuadro.
// - window.__ready pasa a true cuando las fuentes y los activos están cargados.
(function () {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  // Curvas de la dirección (§2 y §3): expo-out para lo que entra, expo-in para lo que sale, seno para la luz.
  const E = {
    lineal: (p) => p,
    out: (p) => 1 - Math.pow(1 - p, 3),
    expo: (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
    expoIn: (p) => (p <= 0 ? 0 : Math.pow(2, 10 * p - 10)),
    inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    seno: (p) => -(Math.cos(Math.PI * p) - 1) / 2,
    // rebote leve: SOLO el visto de aprobar
    press: (p) => {
      const c1 = 1.56;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
    },
  };
  E.outBack = E.press;
  /** Avance 0 → 1 entre a y a + d, con su curva. */
  const prog = (t, a, d, curva = E.out) => curva(clamp((t - a) / Math.max(d, 1e-6)));
  /** Visible entre a y b, con entrada y salida suaves. */
  const ventana = (t, a, b, entra = 0.3, sale = 0.3) =>
    Math.min(prog(t, a, entra, E.lineal), 1 - prog(t, b - sale, sale, E.lineal));

  /** Tiempos de la animación: los valores por defecto, reemplazados por los que inyecta render.py. */
  const tiempos = (defecto) => Object.assign({}, defecto, window.ANIM_T || {});

  /** Entrada de la dirección (§3.1): opacidad 0 → 1, subida y desenfoque 6 → 0, en expo-out de 560 ms. */
  function entra(el, t, a, o = {}) {
    const d = o.dur ?? 0.56;
    const p = prog(t, a, d, E.expo);
    const op = prog(t, a, d * 0.6, E.lineal);
    const dy = o.dy ?? 12;
    const dx = o.dx ?? 0;
    const s = o.escala ?? 1;
    el.style.opacity = op * (o.alfa ?? 1);
    el.style.transform = 'translate(' + (1 - p) * dx + 'px,' + (1 - p) * dy + 'px) scale(' + lerp(s, 1, p) + ')' + (o.extra || '');
    el.style.filter = p < 1 ? 'blur(' + (1 - p) * (o.blur ?? 6) + 'px)' : 'none';
    return p;
  }
  /** Salida (§3.1): más corta que la entrada, en expo-in de 240 ms. Devuelve el factor de opacidad que queda. */
  const sale = (t, a, d = 0.24) => 1 - prog(t, a, d, E.expoIn);

  /** Número pseudoaleatorio estable en [0, 1) a partir de enteros (para la falla, sin Math.random). */
  function hash(...ns) {
    let h = 2166136261;
    for (const n of ns) {
      h ^= n | 0;
      h = Math.imul(h, 16777619);
      h ^= h >>> 13;
      h = Math.imul(h, 0x5bd1e995);
      h ^= h >>> 15;
    }
    return (h >>> 0) / 4294967296;
  }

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
  const simboloSVG = (tam) =>
    '<svg viewBox="4 2 40 45" width="' + tam + '" height="' + Math.round(tam * 45 / 40) + '"><path d="' + TICKET +
    '" fill="#0e6b63"/><path d="' + VISTO + '" fill="none" stroke="#f4c04e" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // ---------- imágenes que cambian por cuadro: __frame espera a que estén decodificadas ----------
  let pendientes = [];
  function fuente(img, src) {
    if (!src) return;
    if (img.dataset.src !== src) {
      img.dataset.src = src;
      img.src = src;
      pendientes.push(img.decode().catch(() => {}));
    }
  }

  // ---------- activos generados (render.py los inyecta en window.ACTIVOS; si faltan, plan B en CSS) ----------
  const ACT = window.ACTIVOS || {};
  const activo = (clave) => ACT[clave] || null;

  /** Monta una luz dentro de el: el bucle de seda, su imagen fija o el plan B de manchas. */
  function luzMontar(el) {
    if (ACT.seda_bucle || ACT.seda) {
      el.classList.add('seda');
      el.innerHTML = '<img alt="">';
    } else {
      el.innerHTML = '<div class="b"></div><div class="b"></div>';
    }
    el.dataset.montada = '1';
  }
  /**
   * La luz de Maíz respira (§3.1: seno, 9 s por mitad) y deriva. o.alfa es la intensidad (0 a 1); o.escala, un
   * multiplicador de tamaño. Con el bucle de video, sus cuadros van en vaivén (sin salto al volver al inicio).
   */
  function luz(el, t, o = {}) {
    if (!el.dataset.montada) luzMontar(el);
    const fase = E.seno((Math.sin((t / 9) * Math.PI - Math.PI / 2) + 1) / 2);   // 0 → 1 → 0 cada 18 s, en seno
    const resp = 0.5 + 0.5 * Math.sin((t / 2.6) * Math.PI);                     // un pulso corto, muy leve
    const s = (o.escala ?? 1) * (1 + 0.1 * fase + 0.015 * resp);
    const dx = lerp(-3, 3, fase);
    const dy = lerp(2, -2, fase);
    const rot = lerp(-4, 5, fase);
    el.style.opacity = clamp(o.alfa ?? 1);
    el.style.transform = 'translate(' + dx + '%,' + dy + '%) rotate(' + rot + 'deg) scale(' + s + ')';
    const img = el.querySelector('img');
    if (img) {
      const b = ACT.seda_bucle;
      if (b && b.n > 1) {
        const k = Math.floor((t + (o.desfase ?? 0)) * 30);
        const per = 2 * (b.n - 1);
        const m = ((k % per) + per) % per;
        const i = m < b.n ? m : per - m;
        fuente(img, b.base + 's' + String(i + 1).padStart(5, '0') + '.jpg');
      } else {
        fuente(img, ACT.seda);
      }
    } else {
      el.querySelectorAll('.b').forEach((b, i) => {
        b.style.transform = i ? 'rotate(180deg) scale(.8)' : 'none';
      });
    }
  }

  // ---------- escritura en vivo ----------
  /** Teclea texto en el con avance p (0 → 1). El cursor parpadea cuando no se escribe. */
  function teclear(el, texto, p, t, cursor = true) {
    const n = Math.round(clamp(p) * texto.length);
    const visible = texto.slice(0, n);
    const escribe = p > 0 && p < 1;
    const parpadeo = escribe || Math.floor(t / 0.53) % 2 === 0;
    el.innerHTML = visible.replace(/&/g, '&amp;').replace(/</g, '&lt;') +
      (cursor ? '<span class="cursor" style="opacity:' + (parpadeo ? 1 : 0) + '"></span>' : '');
  }

  // ---------- teléfono con la toma real ----------
  /**
   * Monta el marco de dispositivo en el (un .tel-escena con su posición y tamaño). Devuelve el objeto que usa
   * telefono(): la toma window.TOMAS[clave] = { base, n, archivo } con sus cuadros a 30 fps, o null si falta.
   */
  function telefonoMontar(el, clave = 'telefono') {
    el.classList.add('tel-escena');
    el.innerHTML = '<div class="tel"><div class="pantalla" data-qa-pantalla><img alt=""></div><div class="brillo"></div></div>';
    const toma = (window.TOMAS || {})[clave] || null;
    const pant = el.querySelector('.pantalla');
    if (!toma) {
      pant.innerHTML += '<div class="pendiente">' + icono('camera', 48) + '<b>Toma pendiente</b><span>' +
        ((window.TOMAS_FALTAN || {})[clave] || '') + '</span></div>';
    }
    return { el, tel: el.querySelector('.tel'), img: pant.querySelector('img'), pantalla: pant, toma };
  }
  /** Pone el cuadro de la toma del instante t (en segundos desde el inicio de la toma); el último se sostiene. */
  function tomaCuadro(api, t) {
    if (!api.toma) return;
    const i = clamp(Math.floor(t * 30 + 1e-6), 0, api.toma.n - 1);
    fuente(api.img, api.toma.base + 't' + String(i + 1).padStart(5, '0') + '.jpg');
  }

  /** Puntero de toque (flecha) como SVG. */
  const PUNTERO = '<svg viewBox="0 0 24 24"><path d="M5 3l14 8.5-6.2 1.3L9.5 19z" fill="#ffffff" stroke="#0b1312" stroke-width="1.4" stroke-linejoin="round"/></svg>';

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

  /** Caja (en el cuadro) de cada pantalla de teléfono visible: qa.py comprueba que la capa no la tape. */
  function pantallas() {
    const out = [];
    document.querySelectorAll('[data-qa-pantalla]').forEach((el) => {
      if (alfaEfectiva(el) < 0.05) return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      out.push({ x: r1(r.left), y: r1(r.top), w: r1(r.width), h: r1(r.height) });
    });
    return out;
  }

  let ANIM = null;
  function registrar(anim) {
    ANIM = anim;
    window.ANIM_DUR = anim.dur;
  }

  window.__ready = false;
  window.__frame = async (t) => {
    const t0 = performance.now();
    pendientes = [];
    ANIM.render(t);
    if (pendientes.length) await Promise.all(pendientes);
    return {
      id: ANIM.id,
      t: t,
      cajas: cajas(),
      pantallas: pantallas(),
      huecos: ANIM.huecos ? ANIM.huecos(t) : [],
      ms: Math.round(performance.now() - t0),
    };
  };

  const FUENTES = [
    '800 40px "Bricolage Grotesque"',
    '400 40px "Atkinson Hyperlegible Next"',
    '600 40px "Atkinson Hyperlegible Next"',
    '700 40px "Atkinson Hyperlegible Next"',
    '400 40px "Atkinson Hyperlegible Mono"',
    '400 40px "Source Serif 4"',
  ];
  /** Precarga una imagen (los activos fijos), para que el primer cuadro ya la tenga. */
  const precargar = (src) => (src ? new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; i.src = src; }) : null);
  Promise.all([
    ...FUENTES.map((f) => document.fonts.load(f)),
    ...['seda', 'ticket'].map((k) => precargar(ACT[k])),
    ...Object.values(ACT.objetos || {}).map(precargar),
  ])
    .then(() => document.fonts.ready)
    .then(async () => {
      if (ANIM) await window.__frame(0);
      window.__ready = true;
    });

  window.RL = {
    clamp, lerp, E, prog, ventana, tiempos, entra, sale, hash, icono, registrar, TICKET, VISTO, simboloSVG,
    fuente, activo, luz, teclear, telefonoMontar, tomaCuadro, PUNTERO,
  };
})();
