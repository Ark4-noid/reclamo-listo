// Panel «Mis reclamos» para Deska.
// Muestra el estado de los reclamos hechos con Reclamo Listo. Solo lee el resumen público de
// cada caso: no crea reclamos ni muestra la carta ni datos personales.
//
// La primera mitad es lógica pura (se prueba con Vitest); la segunda pinta y habla con Deska.

export const HOST = 'reclamo-listo-omega.vercel.app';
export const CLAVE_CASOS = 'casos';
export const MAX_CASOS = 20;
export const REFRESCO_MS = 60_000;
export const ESPERA_MAXIMA_MS = 10_000;

export const TEXTOS = {
  vacio: 'Pega aquí el enlace de tu reclamo',
  cargando: 'Consultando tus reclamos…',
  sinConexion: 'No pudimos consultar. Reintentaremos.',
  fueraDeDeska: 'Este panel funciona dentro de Deska.',
  filaConsultando: 'Consultando…',
  filaSinDatos: 'Todavía no pudimos consultarlo.',
  filaGuardada: 'Reclamo guardado',
  filaNoExiste: 'Este reclamo ya no existe',
  filaNoExisteDetalle: 'Puedes quitarlo de tu lista.',
  sinNombre: 'Reclamo en preparación',
  quitar: 'Quitar',
  enlaceInvalido: 'Ese enlace no parece de un reclamo. Cópialo desde la pantalla de tu reclamo.',
  repetido: 'Ese reclamo ya está en tu lista.',
  listaLlena: 'Tu lista está llena. Quita un reclamo para agregar otro.',
  noEncontrado: 'No encontramos ese reclamo. Revisa el enlace.',
  agregarSinConexion: 'No pudimos consultar. Intenta de nuevo en un momento.',
  agregado: 'Reclamo agregado.',
  comprobando: 'Comprobando…',
  noSeGuardo: 'No pudimos guardar tu lista. Intenta de nuevo.',
  // La palabra del chip de estado (siempre junto a su ícono).
  chipPreparacion: 'En preparación',
  chipTeToca: 'Te toca a ti',
  chipEnviado: 'Enviado',
  chipEscalado: 'Escalado',
  chipVigilando: 'Vigilando',
  chipResuelto: 'Resuelto',
  chipProblema: 'Con un problema',
  chipVencio: 'Venció',
  chipSinDatos: 'Sin datos',
  chipSinNovedades: 'Sin novedades',
};

// El id de un caso son 21 caracteres de este alfabeto (nanoid).
const ID_CASO = /^[A-Za-z0-9_-]{21}$/;
const RUTA_CASO = /^\/caso\/([^/]+)\/?$/;

const ESTADOS = [
  'recibido', 'procesando', 'listo_para_aprobar', 'enviado', 'toca_seguimiento', 'resuelto', 'escalado', 'error',
  'plazos_guardados',
];

// Qué color de estado lleva cada uno (la clase del chip y de su ícono).
const TONOS = {
  recibido: 'neutro',
  procesando: 'neutro',
  listo_para_aprobar: 'accion',
  enviado: 'curso',
  toca_seguimiento: 'accion',
  resuelto: 'ok',
  escalado: 'curso',
  error: 'error',
  // Solo se guardaron los plazos de garantía: no hay nada que hacer hasta el aviso.
  plazos_guardados: 'curso',
};

/**
 * Saca el id del caso de lo que la persona pegó: el id solo, o el enlace del caso.
 * El enlace tiene que ser de Reclamo Listo (https://HOST exacto, sin usuario ni contraseña):
 * un enlace de otro sitio con la misma forma no se acepta.
 */
export function extraerId(texto) {
  if (typeof texto !== 'string') return null;
  const limpio = texto.trim();
  if (limpio === '' || limpio.length > 2048) return null;
  if (ID_CASO.test(limpio)) return limpio;

  const conProtocolo = limpio.includes('://') ? limpio : `https://${limpio}`;
  let url;
  try {
    url = new URL(conProtocolo);
  } catch {
    return null;
  }
  if (url.origin !== `https://${HOST}` || url.username !== '' || url.password !== '') return null;
  const partes = RUTA_CASO.exec(url.pathname);
  if (!partes) return null;
  let id;
  try {
    id = decodeURIComponent(partes[1]);
  } catch {
    return null;
  }
  return ID_CASO.test(id) ? id : null;
}

/** Lo guardado en Deska puede venir vacío o dañado: deja solo ids válidos, sin repetir. */
export function normalizarLista(valor) {
  if (!Array.isArray(valor)) return [];
  const ids = [];
  for (const id of valor) {
    if (typeof id === 'string' && ID_CASO.test(id) && !ids.includes(id)) ids.push(id);
    if (ids.length === MAX_CASOS) break;
  }
  return ids;
}

export function urlResumen(id) {
  return `https://${HOST}/api/publico/casos/${encodeURIComponent(id)}`;
}

function textoONulo(valor, maximo) {
  if (typeof valor !== 'string') return null;
  const limpio = valor.trim();
  return limpio === '' ? null : limpio.slice(0, maximo);
}

/** Valida la respuesta de la ruta pública y conserva solo lo que el panel muestra. */
export function leerResumen(valor) {
  if (valor === null || typeof valor !== 'object') return null;
  const estadoTexto = textoONulo(valor.estadoTexto, 200);
  if (typeof valor.estado !== 'string' || estadoTexto === null) return null;
  return {
    estado: valor.estado,
    estadoTexto,
    tienda: textoONulo(valor.tienda, 80),
    producto: textoONulo(valor.producto, 120),
  };
}

/**
 * Pide el resumen de un caso. Nunca lanza.
 * «no_existe» solo cuando el servidor lo dice con su código: un 404 cualquiera (ruta sin
 * desplegar, dominio caído) cuenta como falla de conexión, para no invitar a quitar un caso vivo.
 */
export async function consultar(id, pedir, esperaMaximaMs = ESPERA_MAXIMA_MS) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), esperaMaximaMs);
  try {
    const respuesta = await pedir(urlResumen(id), {
      method: 'GET',
      cache: 'no-store',
      credentials: 'omit',
      signal: corte.signal,
    });
    if (respuesta.ok) {
      const resumen = leerResumen(await respuesta.json());
      return resumen ? { tipo: 'ok', resumen } : { tipo: 'sin_conexion' };
    }
    if (respuesta.status === 404) {
      const cuerpo = await respuesta.json().catch(() => null);
      if (cuerpo?.error?.codigo === 'CASO_NO_EXISTE') return { tipo: 'no_existe' };
    }
    return { tipo: 'sin_conexion' };
  } catch {
    return { tipo: 'sin_conexion' };
  } finally {
    clearTimeout(reloj);
  }
}

/** «{producto} — {tienda}», con lo que haya. */
export function titulo(resumen) {
  if (resumen.producto && resumen.tienda) return `${resumen.producto} — ${resumen.tienda}`;
  return resumen.producto ?? resumen.tienda ?? TEXTOS.sinNombre;
}

export function tono(estado) {
  return ESTADOS.includes(estado) ? TONOS[estado] : 'neutro';
}

// Ícono y palabra del chip de cada estado. El color sale del tono; «prep» es el tono neutro
// cuando el equipo está trabajando en el caso.
const CHIPS = {
  recibido: { icono: 'reloj', palabra: 'chipPreparacion', clase: 'prep' },
  procesando: { icono: 'reloj', palabra: 'chipPreparacion', clase: 'prep' },
  listo_para_aprobar: { icono: 'aviso', palabra: 'chipTeToca' },
  enviado: { icono: 'enviado', palabra: 'chipEnviado' },
  toca_seguimiento: { icono: 'aviso', palabra: 'chipTeToca' },
  resuelto: { icono: 'visto', palabra: 'chipResuelto' },
  escalado: { icono: 'enviado', palabra: 'chipEscalado' },
  error: { icono: 'aviso', palabra: 'chipProblema' },
  plazos_guardados: { icono: 'reloj', palabra: 'chipVigilando' },
};

/** El chip de estado de una fila: ícono, palabra y clase de color. Nunca solo color. */
export function chipFila(dato, consultando) {
  if (!dato) {
    return { icono: 'reloj', palabra: consultando ? TEXTOS.filaConsultando : TEXTOS.chipSinDatos, clase: 'neutro' };
  }
  if (dato.tipo === 'no_existe') return { icono: 'reloj', palabra: TEXTOS.chipVencio, clase: 'error' };
  const estado = dato.resumen.estado;
  if (!ESTADOS.includes(estado)) return { icono: 'reloj', palabra: TEXTOS.chipSinNovedades, clase: 'neutro' };
  const chip = CHIPS[estado];
  return { icono: chip.icono, palabra: TEXTOS[chip.palabra], clase: chip.clase ?? TONOS[estado] };
}

/** Qué se pinta en la fila de un caso, según lo último que se supo de él. */
export function vistaFila(dato, consultando) {
  if (!dato) {
    return {
      titulo: TEXTOS.filaGuardada,
      texto: consultando ? TEXTOS.filaConsultando : TEXTOS.filaSinDatos,
      tono: 'neutro',
      espera: consultando,
      quitarDestacado: false,
    };
  }
  if (dato.tipo === 'no_existe') {
    return {
      titulo: TEXTOS.filaNoExiste,
      texto: TEXTOS.filaNoExisteDetalle,
      tono: 'error',
      espera: false,
      quitarDestacado: true,
    };
  }
  return {
    titulo: titulo(dato.resumen),
    texto: dato.resumen.estadoTexto,
    tono: tono(dato.resumen.estado),
    espera: false,
    quitarDestacado: false,
  };
}

/** Decide qué hacer con lo que la persona pegó, antes de consultar nada. */
export function revisarEnlace(texto, ids) {
  const id = extraerId(texto);
  if (!id) return { ok: false, mensaje: TEXTOS.enlaceInvalido };
  if (ids.includes(id)) return { ok: false, mensaje: TEXTOS.repetido };
  if (ids.length >= MAX_CASOS) return { ok: false, mensaje: TEXTOS.listaLlena };
  return { ok: true, id };
}

// ───────────────────────── Página ─────────────────────────

function crear(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

/** Copia de un ícono de estado: los dibujos viven en la plantilla #iconos de index.html. */
function icono(nombre) {
  const dibujo = document.getElementById('iconos')?.content.querySelector(`[data-icono="${nombre}"]`);
  return dibujo ? dibujo.cloneNode(true) : document.createTextNode('');
}

async function arrancar() {
  const el = {
    aviso: document.getElementById('aviso'),
    cargando: document.getElementById('cargando'),
    vacio: document.getElementById('vacio'),
    vacioTexto: document.getElementById('vacio-texto'),
    lista: document.getElementById('lista'),
    formulario: document.getElementById('agregar'),
    enlace: document.getElementById('enlace'),
    boton: document.getElementById('boton'),
    mensaje: document.getElementById('mensaje'),
  };

  const deska = window.deska;
  let inicio;
  try {
    if (!deska) throw new Error('sin Deska');
    inicio = await deska.ready();
  } catch {
    el.cargando.textContent = TEXTOS.fueraDeDeska;
    return;
  }

  let ids = [];
  const datos = new Map(); // id → último resultado conocido ('ok' o 'no_existe')
  let sinConexion = false;
  let consultando = false;
  let visible = inicio?.visibility?.visible !== false;
  let turno = 0;
  let reloj = null;

  function decir(texto, esError = false) {
    el.mensaje.textContent = texto;
    el.mensaje.classList.toggle('error', esError);
  }

  function pintar() {
    const enfocado = document.activeElement?.dataset?.id;

    el.cargando.hidden = true;
    el.vacio.hidden = ids.length > 0;
    el.vacioTexto.textContent = TEXTOS.vacio;
    el.lista.hidden = ids.length === 0;
    el.aviso.hidden = !(sinConexion && ids.length > 0);
    el.aviso.textContent = TEXTOS.sinConexion;

    el.lista.replaceChildren(...ids.map((id) => {
      const vista = vistaFila(datos.get(id), consultando);
      const chip = chipFila(datos.get(id), consultando);
      const fila = crear('li', `fila ${vista.tono}`);
      // El estado va en un chip: el ícono (.punto) y la palabra, juntos.
      const punto = crear('span', `punto ${vista.tono}${vista.espera ? ' espera' : ''}`);
      punto.setAttribute('aria-hidden', 'true');
      punto.append(icono(chip.icono));
      const etiqueta = crear('p', `chip ${chip.clase}`);
      etiqueta.append(punto, chip.palabra);
      const estado = crear('p', 'estado', vista.texto);
      // Si el detalle solo repite la palabra del chip («Resuelto»), no se muestra dos veces.
      estado.hidden = vista.texto.trim().toLowerCase() === chip.palabra.toLowerCase();
      const texto = crear('div', 'texto');
      texto.append(crear('p', 'titulo', vista.titulo), etiqueta, estado);
      const quitar = crear('button', `quitar${vista.quitarDestacado ? ' destacado' : ''}`, vista.quitarDestacado ? TEXTOS.quitar : '×');
      quitar.type = 'button';
      quitar.dataset.id = id;
      quitar.setAttribute('aria-label', `${TEXTOS.quitar}: ${vista.titulo}`);
      quitar.title = TEXTOS.quitar;
      fila.append(texto, quitar);
      return fila;
    }));

    if (enfocado) {
      for (const boton of el.lista.querySelectorAll('button')) {
        if (boton.dataset.id === enfocado) boton.focus();
      }
    }
  }

  function programar() {
    clearTimeout(reloj);
    reloj = visible && ids.length > 0 ? setTimeout(refrescar, REFRESCO_MS) : null;
  }

  async function refrescar() {
    clearTimeout(reloj);
    reloj = null;
    if (ids.length === 0) {
      sinConexion = false;
      pintar();
      return;
    }
    const miTurno = ++turno;
    const pedidos = [...ids];
    consultando = true;
    pintar();
    const resultados = await Promise.all(pedidos.map((id) => consultar(id, (url, opciones) => fetch(url, opciones))));
    if (miTurno !== turno) return; // otra consulta más nueva tomó el relevo

    consultando = false;
    sinConexion = false;
    resultados.forEach((resultado, i) => {
      const id = pedidos[i];
      if (!ids.includes(id)) return;
      if (resultado.tipo === 'sin_conexion') sinConexion = true;
      else datos.set(id, resultado);
    });
    pintar();
    programar();
  }

  // La lista solo cambia en pantalla después de que Deska confirma que la guardó.
  async function guardar(lista) {
    try {
      await deska.storage.set(CLAVE_CASOS, lista);
      return true;
    } catch {
      return false;
    }
  }

  el.formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const revision = revisarEnlace(el.enlace.value, ids);
    if (!revision.ok) {
      decir(revision.mensaje, true);
      return;
    }
    el.boton.disabled = true;
    decir(TEXTOS.comprobando);
    const resultado = await consultar(revision.id, (url, opciones) => fetch(url, opciones));
    const mensaje = await agregar(revision.id, resultado);
    el.boton.disabled = false;
    decir(mensaje.texto, mensaje.esError);
  });

  async function agregar(id, resultado) {
    if (resultado.tipo === 'no_existe') return { texto: TEXTOS.noEncontrado, esError: true };
    if (resultado.tipo === 'sin_conexion') return { texto: TEXTOS.agregarSinConexion, esError: true };
    // La lista pudo cambiar mientras se comprobaba.
    const otraVez = revisarEnlace(id, ids);
    if (!otraVez.ok) return { texto: otraVez.mensaje, esError: true };
    // Si Deska no guarda, no se agrega nada y el enlace queda en el campo para reintentar.
    if (!(await guardar([id, ...ids]))) return { texto: TEXTOS.noSeGuardo, esError: true };
    ids = [id, ...ids.filter((otro) => otro !== id)];
    datos.set(id, resultado);
    el.enlace.value = '';
    pintar();
    programar();
    return { texto: TEXTOS.agregado, esError: false };
  }

  el.lista.addEventListener('click', async (evento) => {
    const id = evento.target instanceof HTMLElement ? evento.target.dataset.id : undefined;
    if (!id) return;
    if (!(await guardar(ids.filter((otro) => otro !== id)))) {
      decir(TEXTOS.noSeGuardo, true);
      return;
    }
    ids = ids.filter((otro) => otro !== id);
    datos.delete(id);
    if (ids.length === 0) sinConexion = false;
    decir('');
    pintar();
    programar();
    el.enlace.focus();
  });

  deska.on('visibility', (estado) => {
    visible = estado?.visible !== false;
    if (visible) refrescar();
    else {
      clearTimeout(reloj);
      reloj = null;
    }
  });

  // Otra copia del panel cambió la lista.
  deska.on('storage', (cambio) => {
    if (cambio?.key !== CLAVE_CASOS) return;
    const nueva = normalizarLista(cambio.value);
    if (nueva.length === ids.length && nueva.every((id, i) => id === ids[i])) return;
    ids = nueva;
    for (const id of datos.keys()) {
      if (!ids.includes(id)) datos.delete(id);
    }
    // Oculto, solo se repinta: la consulta sale cuando el panel vuelva a verse.
    if (visible) refrescar();
    else pintar();
  });

  try {
    ids = normalizarLista(await deska.storage.get(CLAVE_CASOS));
  } catch {
    ids = [];
  }
  el.enlace.disabled = false;
  el.boton.disabled = false;
  if (visible) await refrescar();
  else pintar();
}

if (typeof document !== 'undefined') arrancar();
