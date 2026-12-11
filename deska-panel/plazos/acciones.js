// Acciones para agentes del panel «Plazos del consumidor». Lógica pura: no toca Deska ni la
// pantalla (se prueba con Vitest). El cálculo viene de nucleo.js, copia generada del núcleo
// de la aplicación (src/services/plazos): este archivo solo da forma a la entrada y la salida.
import { NORMAS_TABLA, calcularPlazos, fechaLarga, montoConMoneda } from './nucleo.js';

export const URL_APP = 'https://reclamo-listo-omega.vercel.app';
export const AVISO_LEGAL = 'Reclamo Listo no es un estudio de abogados y esto no es asesoría legal.';
export const SIGUIENTE = `Para enviar el reclamo de verdad a la tienda, hazlo con Reclamo Listo: ${URL_APP}`;
export const ZONAS = { MX: 'America/Mexico_City', CL: 'America/Santiago' };
export const MAX_CONSULTAS = 10;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
/** Compras más antiguas que esto no tienen plazos vivos: casi siempre son un error al escribir la fecha. */
export const FECHA_MINIMA = '2000-01-01';
const PAISES = ['MX', 'CL'];

/** Fecha de calendario de un instante en la zona del país. */
export function hoyEn(pais, ahora) {
  const formato = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONAS[pais] ?? ZONAS.MX, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const p = Object.fromEntries(formato.formatToParts(ahora).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

export function fechaValida(texto) {
  if (typeof texto !== 'string' || !FECHA.test(texto)) return false;
  const d = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto;
}

function texto(valor, max) {
  return typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

/** Quita las llaves vacías: el esquema de Deska no admite `null`. */
function sinVacios(objeto) {
  return Object.fromEntries(Object.entries(objeto).filter(([, v]) => v !== null && v !== undefined && v !== ''));
}

/** Revisa fechas y país. Devuelve el mensaje de error o null. */
function revisarEntrada(input, hoy) {
  if (!PAISES.includes(input?.pais)) return 'El país debe ser MX o CL.';
  if (!fechaValida(input.fechaCompra)) return 'La fecha de compra debe tener la forma AAAA-MM-DD.';
  if (input.fechaCompra > hoy) return 'La fecha de compra no puede ser posterior a hoy.';
  if (input.fechaCompra < FECHA_MINIMA) return 'La fecha de compra es anterior al año 2000: revísala.';
  for (const campo of ['fechaEntrega', 'fechaFirma']) {
    if (input[campo] == null || input[campo] === '') continue;
    if (!fechaValida(input[campo])) return `${campo} debe tener la forma AAAA-MM-DD.`;
    if (input[campo] < input.fechaCompra) return `${campo} no puede ser anterior a la fecha de compra.`;
  }
  return null;
}

function entradaNucleo(input) {
  return {
    pais: input.pais,
    fechaCompra: input.fechaCompra,
    fechaEntrega: input.fechaEntrega || null,
    fechaFirma: input.fechaFirma || null,
    modalidad: input.enLinea === true ? 'a_distancia' : input.enLinea === false ? 'presencial' : 'desconocida',
    tipo: input.tipo === 'servicio' ? 'servicio' : 'producto',
    garantiaMeses: Number.isInteger(input.garantiaMeses) && input.garantiaMeses > 0 ? input.garantiaMeses : null,
    ofrecidoConGarantia: input.conGarantia === true,
  };
}

function plazoParaAgente(p) {
  return sinVacios({
    id: p.id,
    titulo: p.titulo,
    vence: p.vence,
    diasRestantes: p.diasRestantes,
    certeza: p.certeza,
    base: p.base,
    estado: p.estado,
    texto: p.textoFecha,
    accionDisponible: p.accionDisponible,
    articulo: p.cita,
    fuente: p.fuenteUrl,
    notas: p.supuestos.join(' '),
    pregunta: p.pregunta,
  });
}

function pasoParaAgente(p) {
  return sinVacios({ texto: p.texto, articulo: p.cita, fuente: p.fuenteUrl });
}

/** Acción `calcular_plazos`. `hoy` llega de fuera: la función no lee el reloj. */
export function accionCalcularPlazos(input, hoy) {
  const pais = PAISES.includes(input?.pais) ? input.pais : 'MX';
  const base = { pais, hoy, fechasCalculadas: false, plazos: [], pasos: [], siguiente: SIGUIENTE, aviso: AVISO_LEGAL };
  const error = revisarEntrada(input, hoy);
  if (error) return { ...base, error };
  const r = calcularPlazos(entradaNucleo(input), hoy, { normas: NORMAS_TABLA });
  if (r.error) return { ...base, error: r.error.mensaje };
  return {
    ...base,
    fechasCalculadas: r.fechasCalculadas,
    plazos: r.plazos.map(plazoParaAgente),
    pasos: r.pasos.map(pasoParaAgente),
  };
}

// ---------------------------------------------------------------------------------------------
// Borrador de reclamo
// ---------------------------------------------------------------------------------------------

const norma = (id) => {
  const n = NORMAS_TABLA.find((x) => x.id === id);
  if (!n) throw new Error(`falta la norma ${id}`);
  return n;
};

/** Qué pide la carta y con qué normas, por país y petición. */
const FUNDAMENTOS = {
  MX: {
    cambio: {
      asunto: 'Reclamación por producto defectuoso',
      normas: ['mx-art92', 'mx-art93'],
      plazo: 'reclamo_directo',
      peticion: 'Con fundamento en los artículos 92 y 93 de la Ley Federal de Protección al Consumidor, solicito la reposición del producto por otro en buen estado.',
    },
    devolucion: {
      asunto: 'Reclamación por producto defectuoso',
      normas: ['mx-art92', 'mx-art93'],
      plazo: 'reclamo_directo',
      peticion: 'Con fundamento en los artículos 92 y 93 de la Ley Federal de Protección al Consumidor, solicito la devolución de lo pagado.',
    },
    reparacion: {
      asunto: 'Solicitud de reparación en garantía',
      normas: ['mx-art77'],
      plazo: 'garantia_ofrecida',
      peticion: 'Con fundamento en el artículo 77 de la Ley Federal de Protección al Consumidor, solicito la reparación del producto conforme a la garantía con que se vendió.',
      nota: 'Esta petición aplica si el producto se vendió con garantía. Si no, pide el cambio o la devolución.',
    },
    arrepentirme: {
      asunto: 'Revocación de mi consentimiento de compra',
      normas: ['mx-art56'],
      plazo: 'retracto',
      peticion: 'Con fundamento en el artículo 56 de la Ley Federal de Protección al Consumidor, revoco mi consentimiento sobre esta compra y solicito el reintegro del precio. Entiendo que el flete y el seguro de la devolución corren por mi cuenta.',
      soloEnLinea: true,
    },
  },
  CL: {
    cambio: {
      asunto: 'Reclamo por garantía legal',
      normas: ['cl-art20', 'cl-art21'],
      peticion: 'Con fundamento en los artículos 20 y 21 de la Ley N.º 19.496, ejerzo mi derecho a optar por el cambio del producto.',
    },
    devolucion: {
      asunto: 'Reclamo por garantía legal',
      normas: ['cl-art20', 'cl-art21'],
      peticion: 'Con fundamento en los artículos 20 y 21 de la Ley N.º 19.496, ejerzo mi derecho a optar por la devolución de lo pagado.',
    },
    reparacion: {
      asunto: 'Reclamo por garantía legal',
      normas: ['cl-art20', 'cl-art21'],
      peticion: 'Con fundamento en los artículos 20 y 21 de la Ley N.º 19.496, ejerzo mi derecho a optar por la reparación gratuita del producto.',
    },
    arrepentirme: {
      asunto: 'Ejercicio del derecho a retracto',
      normas: ['cl-art3bis'],
      peticion: 'Con fundamento en el artículo 3.º bis de la Ley N.º 19.496, ejerzo mi derecho a retracto y solicito la devolución de lo pagado.',
      nota: 'Puede que este producto esté excluido del retracto: hay excepciones para productos hechos a medida, de uso personal o que se deterioran rápido.',
      soloEnLinea: true,
    },
  },
};

function juntarLeyes(ids) {
  const normas = ids.map(norma);
  const ley = normas[0].ley;
  const articulos = normas.map((n) => n.articulo.replace(/^artículo /, ''));
  const lista = articulos.length === 1 ? `artículo ${articulos[0]}` : `artículos ${articulos.slice(0, -1).join(', ')} y ${articulos.at(-1)}`;
  return `${lista} de la ${ley}`;
}

/** Acción `armar_borrador_reclamo`. No guarda nada: devuelve el texto. */
export function accionArmarBorrador(input, hoy) {
  const base = { siguiente: SIGUIENTE, enlace: URL_APP, aviso: AVISO_LEGAL };
  const error = revisarEntrada(input, hoy);
  if (error) return { ...base, error };
  const pais = input.pais;
  const tienda = texto(input.tienda, 80);
  const producto = texto(input.producto, 120);
  const problema = texto(input.problema, 1000);
  if (!tienda || !producto || !problema) return { ...base, error: 'Faltan la tienda, el producto o el problema.' };
  const porPais = FUNDAMENTOS[pais];
  const f = typeof input.peticion === 'string' && Object.hasOwn(porPais, input.peticion) ? porPais[input.peticion] : null;
  if (!f) return { ...base, error: 'La petición debe ser cambio, devolucion, reparacion o arrepentirme.' };
  if (f.soloEnLinea && input.enLinea !== true) {
    return {
      ...base,
      error: 'Arrepentirse de la compra es para compras a distancia (en línea o por teléfono). Si el producto falla, pide el cambio o la devolución.',
    };
  }

  const comprobante = pais === 'MX' ? 'el ticket' : 'la boleta';
  const monto = typeof input.monto === 'number' && input.monto > 0
    ? ` por ${montoConMoneda(input.monto, pais === 'MX' ? 'MXN' : 'CLP')}` : '';
  const donde = input.enLinea === true ? ' a distancia' : input.enLinea === false ? ' en su tienda' : '';
  const finProblema = /[.!?]$/.test(problema) ? problema : `${problema}.`;

  const borrador = [
    `Asunto: ${f.asunto}: ${producto}`,
    '',
    `A quien corresponda en ${tienda}:`,
    '',
    `El ${fechaLarga(input.fechaCompra)} compré ${producto}${monto}${donde}. ${finProblema}`,
    '',
    f.peticion,
    '',
    `Adjunto ${comprobante} de compra. Quedo pendiente de su respuesta.`,
    '',
    'Atentamente,',
    '[Tu nombre]',
  ].join('\n');

  // El plazo, si el país tiene fechas: el mismo cálculo que `calcular_plazos`.
  let plazo = null;
  if (f.plazo) {
    const r = calcularPlazos(
      { ...entradaNucleo(input), tipo: 'producto', ofrecidoConGarantia: input.peticion === 'reparacion' || input.conGarantia === true },
      hoy, { normas: NORMAS_TABLA },
    );
    const p = r.plazos.find((x) => x.id === f.plazo);
    if (p?.textoFecha) plazo = `${p.titulo}: ${p.textoFecha}`;
  }

  return sinVacios({
    borrador,
    leyes: juntarLeyes(f.normas),
    fuentes: f.normas.map((id) => `${norma(id).cita}: ${norma(id).fuenteUrl}`),
    plazo,
    notas: f.nota ?? null,
    ...base,
  });
}

// ---------------------------------------------------------------------------------------------
// Despacho y registro de consultas (solo en el dispositivo)
// ---------------------------------------------------------------------------------------------

export const ACCIONES = {
  calcular_plazos: accionCalcularPlazos,
  armar_borrador_reclamo: accionArmarBorrador,
};

/** Respuesta a una llamada de un agente, o null si la acción no existe. */
export function responder(accion, input, ahora) {
  const fn = Object.hasOwn(ACCIONES, accion) ? ACCIONES[accion] : null;
  if (!fn) return null;
  const pais = PAISES.includes(input?.pais) ? input.pais : 'MX';
  return fn(input ?? {}, hoyEn(pais, ahora));
}

/**
 * Lo que queda en la lista «Consultas de agentes». Sin el relato, la tienda ni el producto:
 * solo la acción, el país, la fecha de compra y el resultado en una frase.
 */
export function resumenConsulta(accion, input, salida, ahora) {
  const pais = PAISES.includes(input?.pais) ? input.pais : '—';
  let resultado;
  if (salida?.error) resultado = 'Datos incompletos o inválidos';
  else if (accion === 'calcular_plazos') {
    if (!salida.fechasCalculadas) resultado = 'Pasos generales, sin fechas';
    else {
      const proximo = salida.plazos.filter((p) => p.vence && p.accionDisponible && p.estado !== 'pudo_terminar')
        .sort((a, b) => a.vence.localeCompare(b.vence))[0];
      resultado = proximo ? `${proximo.titulo}: ${proximo.texto}` : 'Sin plazos vigentes';
    }
  } else resultado = `Borrador: ${salida.leyes}`;
  return {
    en: ahora.toISOString(),
    accion,
    pais,
    fechaCompra: fechaValida(input?.fechaCompra) ? input.fechaCompra : null,
    resultado: resultado.slice(0, 200),
  };
}

/** Normaliza la lista guardada: solo entradas con forma válida, las más nuevas primero. */
export function normalizarConsultas(valor) {
  if (!Array.isArray(valor)) return [];
  return valor
    .filter((c) => c && typeof c.en === 'string' && Object.hasOwn(ACCIONES, c.accion) && typeof c.resultado === 'string')
    .slice(0, MAX_CONSULTAS);
}

export function agregarConsulta(lista, consulta) {
  return [consulta, ...normalizarConsultas(lista)].slice(0, MAX_CONSULTAS);
}
