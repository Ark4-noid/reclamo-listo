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

function chip(p) {
  if (p.estado === 'vencido' || p.estado === 'pudo_terminar' || p.diasRestantes == null) return null;
  const dias = p.diasRestantes;
  const texto = dias === 0 ? 'Último día' : dias === 1 ? 'Queda 1 día' : `Quedan ${dias} días`;
  return nodo('span', p.estado === 'por_vencer' ? 'chip pronto' : 'chip', texto);
}

/** Pinta la salida de `calcular_plazos` (la misma que recibe un agente). */
function pintarResultado(caja, salida) {
  caja.replaceChildren();
  caja.hidden = false;
  if (salida.error) {
    caja.append(nodo('p', 'aviso', salida.error));
    return;
  }
  const visibles = salida.plazos.filter((p) => p.estado !== 'no_aplica');
  for (const p of visibles) {
    const tarjeta = nodo('article', `tarjeta ${p.estado}`);
    const cabeza = nodo('div', 'cabeza');
    cabeza.append(nodo('h3', null, p.titulo));
    const c = chip(p);
    if (c) cabeza.append(c);
    tarjeta.append(cabeza);
    if (p.texto) tarjeta.append(nodo('p', 'fecha', p.texto));
    if (p.pregunta) tarjeta.append(nodo('p', 'pregunta', p.pregunta));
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
