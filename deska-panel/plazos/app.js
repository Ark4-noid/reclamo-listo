// Panel «Plazos del consumidor» para Deska. Sin red: el cálculo corre aquí mismo (nucleo.js).
// Expone dos acciones a los agentes de Deska (panel.json → agent.actions) y una interfaz mínima
// para personas: el formulario de plazos y la lista de las últimas consultas de los agentes,
// guardada solo en este equipo con deska.storage.
import {
  accionCalcularPlazos, agregarConsulta, hoyEn, normalizarConsultas, responder, resumenConsulta,
} from './acciones.js';

export const CLAVE_CONSULTAS = 'consultas';

const HORA = new Intl.DateTimeFormat('es', { dateStyle: 'short', timeStyle: 'short' });
const NOMBRE_ACCION = { calcular_plazos: 'Plazos', armar_borrador_reclamo: 'Borrador' };

function nodo(etiqueta, clase, contenido) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (contenido != null) el.textContent = contenido;
  return el;
}

const mayuscula = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

// Íconos de trazo (24 × 24) para los chips y el aviso: el estado nunca va solo en color.
const SVG = 'http://www.w3.org/2000/svg';
const TRAZOS = {
  reloj: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7v5l3 2',
  alarma: 'M12 5a8 8 0 1 0 0 16a8 8 0 0 0 0-16M12 9v4l2.5 1.5M5 3L2 6M22 6l-3-3',
  pregunta: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M9.6 9.2a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2 1-1.2 1.9M12 17h.01',
  pasado: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  alerta: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 8v5M12 16h.01',
};

function icono(nombre) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'icono');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const trazo = document.createElementNS(SVG, 'path');
  trazo.setAttribute('d', TRAZOS[nombre]);
  svg.append(trazo);
  return svg;
}

/** Chip de estado del plazo: ícono, palabra y color juntos. Un plazo que ya pasó va en gris, nunca en rojo. */
function chip(p) {
  let clase = 'curso';
  let dibujo = 'reloj';
  let texto;
  if (p.estado === 'vencido') [clase, dibujo, texto] = ['pasado', 'pasado', 'Ya pasó'];
  else if (p.estado === 'pudo_terminar') [clase, dibujo, texto] = ['pasado', 'pasado', 'Pudo terminar (estimación)'];
  else if (p.estado === 'falta_dato') [clase, dibujo, texto] = ['toca', 'pregunta', 'Falta un dato'];
  else if (p.diasRestantes == null) return null;
  else {
    const dias = p.diasRestantes;
    texto = dias === 0 ? 'Último día' : dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`;
    if (p.estado === 'por_vencer') [clase, dibujo, texto] = ['toca', 'alarma', `Vence pronto · ${texto}`];
  }
  const el = nodo('span', `chip ${clase}`);
  el.append(icono(dibujo), nodo('span', null, texto));
  return el;
}

/** Pinta la salida de `calcular_plazos` (la misma que recibe un agente). */
function pintarResultado(caja, salida) {
  caja.replaceChildren();
  caja.hidden = false;
  if (salida.error) {
    const aviso = nodo('p', 'aviso');
    aviso.append(icono('alerta'), nodo('span', null, salida.error));
    caja.append(aviso);
    return;
  }
  const visibles = salida.plazos.filter((p) => p.estado !== 'no_aplica');
  for (const p of visibles) {
    const tarjeta = nodo('article', `tarjeta ${p.estado}`);
    const cabeza = nodo('div', 'cabeza');
    cabeza.append(nodo('h3', null, p.titulo));
    tarjeta.append(cabeza);
    if (p.texto) tarjeta.append(nodo('p', 'fecha', p.texto));
    if (p.pregunta) tarjeta.append(nodo('p', 'pregunta', p.pregunta));
    const c = chip(p);
    if (c) tarjeta.append(c);
    if (p.notas) tarjeta.append(nodo('p', 'tenue', p.notas));
    const ley = nodo('p', 'ley');
    ley.append(nodo('span', null, `${mayuscula(p.articulo)}. Fuente: `), nodo('span', 'url', p.fuente));
    tarjeta.append(ley);
    caja.append(tarjeta);
  }
  if (salida.pasos.length > 0) {
    caja.append(nodo('p', 'tenue', 'Por ahora no calculamos fechas para Chile. Estos son los pasos generales:'));
    const lista = nodo('ol', 'pasos');
    for (const paso of salida.pasos) {
      const li = nodo('li', null, paso.texto);
      if (paso.articulo) {
        const ley = nodo('span', 'ley');
        ley.append(nodo('span', null, ` ${mayuscula(paso.articulo)}. Fuente: `), nodo('span', 'url', paso.fuente));
        li.append(ley);
      }
      lista.append(li);
    }
    caja.append(lista);
  }
  if (visibles.length === 0 && salida.pasos.length === 0) caja.append(nodo('p', 'tenue', 'No encontramos plazos para esa compra.'));
  caja.append(nodo('p', 'tenue', salida.siguiente));
}

function pintarConsultas(el, consultas) {
  el.lista.replaceChildren();
  el.lista.hidden = consultas.length === 0;
  el.sinConsultas.hidden = consultas.length > 0;
  el.borrar.hidden = consultas.length === 0;
  for (const c of consultas) {
    const li = nodo('li', 'consulta');
    const cuando = new Date(c.en);
    const encabezado = [NOMBRE_ACCION[c.accion], c.pais, c.fechaCompra ? `compra del ${c.fechaCompra}` : null]
      .filter(Boolean).join(' · ');
    li.append(
      nodo('p', 'titulo', encabezado),
      nodo('p', null, c.resultado),
      nodo('p', 'tenue', Number.isNaN(cuando.getTime()) ? '' : HORA.format(cuando)),
    );
    el.lista.append(li);
  }
}

async function arrancar() {
  const deska = globalThis.deska;
  const el = {
    fuera: document.getElementById('fuera'),
    formulario: document.getElementById('formulario'),
    mensaje: document.getElementById('mensaje'),
    resultado: document.getElementById('resultado'),
    lista: document.getElementById('lista-consultas'),
    sinConsultas: document.getElementById('sin-consultas'),
    borrar: document.getElementById('borrar'),
  };
  if (!deska) {
    el.fuera.hidden = false;
    el.formulario.hidden = true;
    return;
  }

  let consultas = [];
  let pintar = false;

  // Las llamadas en cola esperan a este oyente: se registra antes de deska.ready().
  deska.on('agent.action', async ({ callId, action, input }) => {
    const ahora = new Date();
    const salida = responder(action, input, ahora);
    if (!salida) return; // Deska solo envía acciones declaradas en panel.json
    try {
      await deska.agent.respond(callId, salida);
    } catch {
      // La llamada venció o el MCP está apagado: no hay a quién responder.
    }
    try {
      const guardadas = normalizarConsultas(await deska.storage.get(CLAVE_CONSULTAS));
      consultas = agregarConsulta(guardadas, resumenConsulta(action, input, salida, ahora));
      await deska.storage.set(CLAVE_CONSULTAS, consultas);
    } catch {
      // Sin espacio o sin permiso: la respuesta al agente ya salió.
    }
    if (pintar) pintarConsultas(el, consultas);
  });

  // Otra copia del panel (o la página oculta que atiende a los agentes) guardó una consulta.
  deska.on('storage', (cambio) => {
    if (cambio?.key !== CLAVE_CONSULTAS) return;
    consultas = normalizarConsultas(cambio.value);
    if (pintar) pintarConsultas(el, consultas);
  });

  const inicio = await deska.ready();
  // Página oculta que Deska abre solo para atender a un agente: no se pinta nada.
  pintar = inicio?.place !== 'connector';
  if (!pintar) return;

  el.formulario.elements.fechaCompra.value = hoyEn('MX', new Date());

  el.formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const f = el.formulario.elements;
    const meses = Number.parseInt(f.garantiaMeses.value, 10);
    const input = {
      pais: f.pais.value,
      tipo: f.tipo.value,
      fechaCompra: f.fechaCompra.value,
      enLinea: f.enLinea.checked,
      ...(f.fechaEntrega.value ? { fechaEntrega: f.fechaEntrega.value } : {}),
      ...(Number.isInteger(meses) && meses > 0 ? { garantiaMeses: meses } : {}),
    };
    const salida = accionCalcularPlazos(input, hoyEn(input.pais, new Date()));
    el.mensaje.textContent = '';
    pintarResultado(el.resultado, salida);
  });

  el.borrar.addEventListener('click', async () => {
    try {
      await deska.storage.remove(CLAVE_CONSULTAS);
      consultas = [];
      pintarConsultas(el, consultas);
    } catch {
      el.mensaje.textContent = 'No pudimos borrar la lista. Intenta de nuevo.';
    }
  });

  try {
    consultas = normalizarConsultas(await deska.storage.get(CLAVE_CONSULTAS));
  } catch {
    consultas = [];
  }
  pintarConsultas(el, consultas);
}

if (typeof document !== 'undefined') arrancar();
