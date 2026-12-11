// Escena con teléfono (C1 a C4): la grabación real de la app dentro de un marco de dispositivo sin marca, con la luz
// Maíz detrás (dirección v2 §7). El marco entra con una leve rotación 3D (rotateY −8°) que se endereza al empezar la
// acción. La columna derecha (x ≥ 840) queda para lo que acompaña a la toma y para los subtítulos.
//
// RL.escenaTel({ accion, entrada }) monta la luz y el teléfono al principio de #escena y devuelve render(t).
// - accion: segundo en que el teléfono se endereza.
// - entrada: 'giro' para la tarjeta en perspectiva que entra girando (C3); por defecto ya está en el cuadro al corte.
// La cámara (window.TOMAS.telefono.camara: claves {t, escala, fx, fy}) agranda el teléfono alrededor de un punto de su
// pantalla, sin cambiar ni tapar el contenido de la app.
(function () {
  const { prog, E, lerp, clamp } = RL;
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
  RL.escenaTel = function (o = {}) {
    const escena = document.getElementById('escena');
    const luz = document.createElement('div');
    luz.className = 'luz';
    Object.assign(luz.style, { left: TEL.x + TEL.w / 2 - 620 + 'px', top: TEL.y + TEL.h / 2 - 560 + 'px', width: '1240px', height: '1120px' });
    const tel = document.createElement('div');
    Object.assign(tel.style, { left: TEL.x + 'px', top: TEL.y + 'px', width: TEL.w + 'px', height: TEL.h + 'px' });
    escena.prepend(tel);
    escena.prepend(luz);
    const api = RL.telefonoMontar(tel, 'telefono');
    const accion = o.accion ?? 0.4;
    const cam = api.toma ? api.toma.camara : null;

    return function render(t) {
      // la luz detrás del teléfono; con la app en pantalla se queda baja (§7: 30 % en las orillas)
      RL.luz(luz, t, { alfa: o.alfaLuz ?? 0.62, escala: 0.95 });
      // marco: rotateY −8° que se endereza al empezar la acción (escena de 900 ms en expo-out)
      const pa = prog(t, accion, 0.9, E.expo);
      let ry = lerp(-8, 0, pa);
      let rx = lerp(2, 0, pa);
      let op = 1;
      let tz = 0;
      if (o.entrada === 'giro') {   // la tarjeta en perspectiva que entra girando (C3)
        const pg = prog(t, 0, 0.9, E.expo);
        ry = lerp(-38, 0, pg);
        rx = lerp(14, 0, pg);
        tz = lerp(-260, 0, pg);
        op = prog(t, 0, 0.3, E.lineal);
      }
      api.tel.style.transform = 'translateZ(' + tz + 'px) rotateY(' + ry + 'deg) rotateX(' + rx + 'deg)';
      api.el.style.opacity = op;
      const c = camara(cam, t);
      api.el.style.transformOrigin = (12 + c.fx * (TEL.w - 24)) + 'px ' + (12 + c.fy * (TEL.h - 24)) + 'px';
      api.el.style.transform = 'scale(' + c.escala + ')';
      RL.tomaCuadro(api, t);
    };
  };
})();
