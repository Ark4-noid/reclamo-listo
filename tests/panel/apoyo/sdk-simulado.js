// Simulador mínimo de `window.deska` para abrir el panel en un navegador común.
// Solo cubre lo que usa «Mis reclamos»: ready, storage, on y los tokens de tema.
// NO va dentro de la carpeta del panel: en Deska, /__deska/sdk.js lo sirve la aplicación.
// La prueba deja la configuración en `window.__SIMULADOR` antes de cargar la página.
(() => {
  const TEMAS = {
    dark: {
      '--deska-bg': 'rgb(24, 25, 28)',
      '--deska-surface': 'rgb(34, 36, 40)',
      '--deska-surface-raised': 'rgb(44, 46, 52)',
      '--deska-text': 'rgb(236, 237, 240)',
      '--deska-text-secondary': 'rgb(168, 172, 180)',
      '--deska-text-tertiary': 'rgb(120, 124, 134)',
      '--deska-accent': 'rgb(96, 148, 255)',
      '--deska-on-accent': 'rgb(12, 18, 32)',
      '--deska-border': 'rgb(54, 57, 64)',
      '--deska-focus': 'rgb(138, 176, 255)',
      '--deska-danger': 'rgb(240, 98, 98)',
      '--deska-success': 'rgb(74, 190, 130)',
      '--deska-font-ui': 'system-ui, "Segoe UI", sans-serif',
      '--deska-font-mono': 'ui-monospace, Consolas, monospace',
      '--deska-radius': '10px',
      '--deska-radius-small': '6px',
    },
    light: {
      '--deska-bg': 'rgb(250, 250, 251)',
      '--deska-surface': 'rgb(255, 255, 255)',
      '--deska-surface-raised': 'rgb(255, 255, 255)',
      '--deska-text': 'rgb(28, 30, 34)',
      '--deska-text-secondary': 'rgb(92, 97, 108)',
      '--deska-text-tertiary': 'rgb(140, 145, 156)',
      '--deska-accent': 'rgb(40, 98, 220)',
      '--deska-on-accent': 'rgb(255, 255, 255)',
      '--deska-border': 'rgb(224, 226, 231)',
      '--deska-focus': 'rgb(40, 98, 220)',
      '--deska-danger': 'rgb(200, 52, 52)',
      '--deska-success': 'rgb(30, 140, 86)',
      '--deska-font-ui': 'system-ui, "Segoe UI", sans-serif',
      '--deska-font-mono': 'ui-monospace, Consolas, monospace',
      '--deska-radius': '10px',
      '--deska-radius-small': '6px',
    },
  };

  const config = window.__SIMULADOR ?? {};
  const modo = config.modo === 'light' ? 'light' : 'dark';
  const guardado = new Map(Object.entries(config.guardado ?? {}));
  const oyentes = new Map();
  const visibilidad = { visible: config.visible !== false, idle: false };
  let listo = null;
  let fallaAlGuardar = config.fallaAlGuardar === true;

  function emitir(nombre, dato) {
    for (const fn of oyentes.get(nombre) ?? []) fn(dato);
  }

  function escribirTema() {
    const raiz = document.documentElement;
    for (const [nombre, valor] of Object.entries(TEMAS[modo])) raiz.style.setProperty(nombre, valor);
    raiz.style.colorScheme = modo;
  }

  window.deska = {
    ready() {
      listo ??= Promise.resolve().then(() => {
        escribirTema();
        return {
          panel: { id: 'reclamo-listo', name: 'Mis reclamos', version: '0.0.0', dev: true },
          place: 'panel',
          theme: { mode: modo, tokens: TEMAS[modo] },
          visibility: { ...visibilidad },
          permissions: [],
          declined: [],
          locale: 'es',
          frames: { panel: true, extras: false },
        };
      });
      return listo;
    },
    storage: {
      async get(clave) {
        return guardado.has(clave) ? structuredClone(guardado.get(clave)) : null;
      },
      async set(clave, valor) {
        if (fallaAlGuardar) throw Object.assign(new Error('storage_full'), { code: 'storage_full' });
        guardado.set(clave, structuredClone(valor));
        return true;
      },
      async remove(clave) {
        guardado.delete(clave);
        return true;
      },
      async keys() {
        return [...guardado.keys()];
      },
    },
    on(nombre, fn) {
      if (!oyentes.has(nombre)) oyentes.set(nombre, new Set());
      oyentes.get(nombre).add(fn);
      return () => oyentes.get(nombre).delete(fn);
    },
  };

  // Palancas para la prueba.
  window.__simulador = {
    guardado: () => Object.fromEntries(guardado),
    fallarAlGuardar(falla) {
      fallaAlGuardar = falla;
    },
    // Otra copia del panel cambió lo guardado: Deska avisa con el evento «storage».
    cambiarDesdeOtraCopia(clave, valor) {
      guardado.set(clave, structuredClone(valor));
      emitir('storage', { key: clave, value: structuredClone(valor) });
    },
    verse(visible) {
      visibilidad.visible = visible;
      emitir('visibility', { ...visibilidad });
    },
  };
})();
