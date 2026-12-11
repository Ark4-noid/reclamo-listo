// Escena con teléfono (C1 a C4): la grabación real de la app dentro de un marco de dispositivo sin marca, recto y sin luz
// detrás (dirección §11: la luz Maíz solo en B y H, sin rotaciones decorativas). La columna derecha (x ≥ 840) queda
// para lo que acompaña a la toma y para los subtítulos.
//
// RL.escenaTel() monta el teléfono al principio de #escena y devuelve render(t).
// La cámara (window.TOMAS.telefono.camara: claves {t, escala, fx, fy}) agranda el teléfono alrededor de un punto de su
// pantalla, sin cambiar ni tapar el contenido de la app.
(function () {
  const { E, lerp, clamp } = RL;
  // Pantalla de 780 × 1688 (390 × 844 a doble resolución) a 860 px de alto, con 12 px de marco
  const TEL = { x: 262, y: 150, w: 422, h: 884 };

  function camara(claves, t) {
    if (!claves || !claves.length) return { escala: 1, fx: 0.5, fy: 0.5 };
    const ks = [...claves].sort((a, b) => a.t - b.t);
    if (t <= ks[0].t) return ks[0];
    for (let i = 0; i < ks.length - 1; i++) {
      const a = ks[i];
      const b = ks[i + 1];
      if (t < b.t) {
        const p = E.inOut(clamp((t - a.t) / Math.max(b.t - a.t, 1e-3)));
        return { escala: lerp(a.escala, b.escala, p), fx: lerp(a.fx, b.fx, p), fy: lerp(a.fy, b.fy, p) };
      }
    }
    return ks[ks.length - 1];
  }

  RL.TEL = TEL;
  RL.escenaTel = function () {
    const escena = document.getElementById('escena');
    const tel = document.createElement('div');
    Object.assign(tel.style, { left: TEL.x + 'px', top: TEL.y + 'px', width: TEL.w + 'px', height: TEL.h + 'px' });
    escena.prepend(tel);
    const api = RL.telefonoMontar(tel, 'telefono');
    const cam = api.toma ? api.toma.camara : null;

    return function render(t) {
      const c = camara(cam, t);
      api.el.style.transformOrigin = (12 + c.fx * (TEL.w - 24)) + 'px ' + (12 + c.fy * (TEL.h - 24)) + 'px';
      api.el.style.transform = 'scale(' + c.escala + ')';
      RL.tomaCuadro(api, t);
    };
  };
})();
