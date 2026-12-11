// Núcleo puro de «Tus plazos» (docs/spec/v2/06-garantia-retracto.md §3, con R10 y R11 de
// docs/spec/v2/10-cambios-de-revision.md, que manda). Sin red, sin reloj implícito y sin Next:
// `hoy` llega siempre por parámetro y la tabla de normas también, para que este mismo código
// corra en el servidor, en las pruebas y, copiado tal cual, en el panel de Deska.
import type { Fecha } from '@/contracts';
import { diasEntre, fechaLarga, sumarDias, sumarDiasHabiles, sumarMeses } from '@/lib/fechas';

// ---------------------------------------------------------------------------------------------
// Tipos. `Plazo` vive aquí mientras `src/contracts` no lo tenga: el integrador (C0) lo unifica.
// Campos de 06 §3 más `certeza` y `base` (R10), `cita` y `fuenteUrl` (cada artículo con su fuente).
// ---------------------------------------------------------------------------------------------

export type PaisPlazos = 'MX' | 'CL';
export type Modalidad = 'a_distancia' | 'presencial' | 'desconocida';
export type TipoCompra = 'producto' | 'servicio';
export type PlazoId = 'retracto' | 'reclamo_directo' | 'garantia_legal' | 'garantia_ofrecida';
export type Certeza = 'confirmada' | 'estimada' | 'minimo_legal';
/** Qué fecha se usó como base del cálculo. */
export type BaseFecha = 'entrega' | 'firma' | 'compra';
/**
 * `pudo_terminar`: la fecha calculada ya pasó, pero el plazo es una estimación (base estimada,
 * mínimo legal o días hábiles sin feriados). R10: nunca se declara vencido ni oculta la acción.
 */
export type EstadoPlazo = 'vigente' | 'por_vencer' | 'vencido' | 'pudo_terminar' | 'no_aplica' | 'falta_dato';

export type EntradaPlazos = {
  pais: PaisPlazos;
  fechaCompra: Fecha;
  /** Fecha en que se recibió el bien, leída del documento o confirmada por la persona. */
  fechaEntrega?: Fecha | null;
  /** Fecha de firma del contrato (relevante en servicios y en ventas con contrato). */
  fechaFirma?: Fecha | null;
  modalidad: Modalidad;
  tipo: TipoCompra;
  /** Duración de la garantía escrita en el documento o dicha por la persona, en meses. */
  garantiaMeses?: number | null;
  /** Consta que el bien se ofreció con garantía, aunque no se sepa por cuánto. */
  ofrecidoConGarantia?: boolean;
};

/** Lo mínimo que el cálculo necesita de una norma. `Norma` y `NormaVerificada` lo cumplen. */
export type NormaPlazo = {
  id: string;
  pais: PaisPlazos;
  ley: string;
  articulo: string;
  cita: string;
  fuenteUrl: string;
};

export type Plazo = {
  id: PlazoId;
  titulo: string;
  /** Fecha límite (inclusive: el plazo vence al final de ese día). `null`: no se puede calcular. */
  vence: Fecha | null;
  /** Fecha base usada. */
  desde: Fecha | null;
  base: BaseFecha | null;
  /** Compatibilidad con 06 §3 (`firma` cuenta como `entrega`). */
  baseUsada: 'entrega' | 'compra';
  certeza: Certeza;
  estado: EstadoPlazo;
  diasRestantes: number | null;
  /** El plazo se cuenta en días hábiles de lunes a viernes, sin feriados: siempre es estimación. */
  diasHabilesSinFeriados: boolean;
  /** «Arrepentirme» o «Hacer el reclamo» sigue visible. Falso solo si venció con certeza o no aplica. */
  accionDisponible: boolean;
  /** Texto de la fecha para mostrar tal cual («Hasta el…», «Al menos hasta el…»). */
  textoFecha: string | null;
  /** Pregunta que falta responder para afinar el plazo. */
  pregunta: string | null;
  norma: string;
  cita: string;
  fuenteUrl: string;
  supuestos: string[];
  /** Lo programa el mensajero (C6); el núcleo no conoce la hora ni la zona del aviso. */
  avisoEl: null;
};

/** Paso general sin fechas (Chile con R11 apagado). */
export type PasoGeneral = { texto: string; norma: string | null; cita: string | null; fuenteUrl: string | null };

export type ResultadoPlazos = {
  pais: PaisPlazos;
  /** Falso cuando el país no tiene el cálculo de fechas encendido: solo hay `pasos`. */
  fechasCalculadas: boolean;
  plazos: Plazo[];
  pasos: PasoGeneral[];
};

export type ContextoPlazos = {
  normas: readonly NormaPlazo[];
  /** R11 (`PLAZOS_PAISES`): países con fechas calculadas. Por defecto, solo México. */
  paisesConFechas?: readonly PaisPlazos[];
};

/** Una regla de país: el punto de extensión de R11. */
export type ReglaPais = (e: EntradaPlazos, hoy: Fecha, normas: BuscarNorma) => Plazo[];
type BuscarNorma = (id: string) => NormaPlazo;

// ---------------------------------------------------------------------------------------------
// Textos
// ---------------------------------------------------------------------------------------------

export const SUPUESTO_SIN_FERIADOS = 'Estimación: no contamos feriados.';
export const SUPUESTO_DESDE_COMPRA =
  'Contamos desde la fecha de tu compra. Si lo recibiste después, tienes más días.';
export const TEXTO_YA_PASO = 'Este plazo ya pasó. Puede que tu garantía te cubra por más tiempo.';
export const PREGUNTA_ENTREGA = '¿Qué día lo recibiste?';
export const PREGUNTA_MODALIDAD = '¿Lo compraste por internet o por teléfono?';

const DIAS_POR_VENCER: Readonly<Record<PlazoId, number>> = {
  retracto: 3, reclamo_directo: 15, garantia_legal: 15, garantia_ofrecida: 15,
};

// ---------------------------------------------------------------------------------------------
// Ayudas
// ---------------------------------------------------------------------------------------------

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function validarFecha(nombre: string, f: Fecha | null | undefined): void {
  if (f == null) return;
  if (!FECHA.test(f) || Number.isNaN(Date.parse(`${f}T00:00:00Z`)) || new Date(`${f}T00:00:00Z`).toISOString().slice(0, 10) !== f) {
    throw new Error(`calcularPlazos: ${nombre} inválida (${f})`);
  }
}

type Base = { desde: Fecha; base: BaseFecha; confirmada: boolean };

/** Art. 56: la fecha posterior entre la entrega y la firma. Sin ninguna, la compra (estimada). */
function baseRevocacion(e: EntradaPlazos): Base {
  const { fechaEntrega: entrega, fechaFirma: firma } = e;
  if (entrega && firma) {
    return firma > entrega
      ? { desde: firma, base: 'firma', confirmada: true }
      : { desde: entrega, base: 'entrega', confirmada: true };
  }
  if (entrega) return { desde: entrega, base: 'entrega', confirmada: true };
  if (firma) return { desde: firma, base: 'firma', confirmada: true };
  return { desde: e.fechaCompra, base: 'compra', confirmada: false };
}

/** Recepción del bien: la entrega si se conoce; si no, la compra (cálculo prudente, nunca alarga). */
function baseRecepcion(e: EntradaPlazos): Base {
  return e.fechaEntrega
    ? { desde: e.fechaEntrega, base: 'entrega', confirmada: true }
    : { desde: e.fechaCompra, base: 'compra', confirmada: false };
}

type Armado = {
  id: PlazoId;
  titulo: string;
  norma: NormaPlazo;
  vence: Fecha;
  base: Base;
  certeza: Certeza;
  diasHabilesSinFeriados: boolean;
  supuestos: string[];
  pregunta: string | null;
};

function armar(a: Armado, hoy: Fecha): Plazo {
  const diasRestantes = diasEntre(hoy, a.vence);
  // R10: solo un plazo confirmado y contado en días corridos puede declararse vencido.
  const esEstimacion = a.certeza !== 'confirmada' || a.diasHabilesSinFeriados;
  let estado: EstadoPlazo;
  if (diasRestantes < 0) estado = esEstimacion ? 'pudo_terminar' : 'vencido';
  else if (diasRestantes <= DIAS_POR_VENCER[a.id]) estado = 'por_vencer';
  else estado = 'vigente';

  const fecha = fechaLarga(a.vence);
  let textoFecha: string;
  if (estado === 'vencido') textoFecha = TEXTO_YA_PASO;
  else if (estado === 'pudo_terminar') textoFecha = `Según nuestra estimación, este plazo pudo terminar el ${fecha}.`;
  else if (a.certeza === 'minimo_legal') textoFecha = `Al menos hasta el ${fecha}`;
  else if (esEstimacion) textoFecha = `Hasta el ${fecha} (estimación)`;
  else textoFecha = `Hasta el ${fecha}`;

  return {
    id: a.id,
    titulo: a.titulo,
    vence: a.vence,
    desde: a.base.desde,
    base: a.base.base,
    baseUsada: a.base.base === 'compra' ? 'compra' : 'entrega',
    certeza: a.certeza,
    estado,
    diasRestantes,
    diasHabilesSinFeriados: a.diasHabilesSinFeriados,
    accionDisponible: estado !== 'vencido',
    textoFecha,
    pregunta: a.pregunta,
    norma: a.norma.id,
    cita: a.norma.cita,
    fuenteUrl: a.norma.fuenteUrl,
    supuestos: a.supuestos.slice(0, 3),
    avisoEl: null,
  };
}

function sinFecha(
  id: PlazoId, titulo: string, norma: NormaPlazo, estado: 'no_aplica' | 'falta_dato',
  supuestos: string[], pregunta: string | null,
): Plazo {
  return {
    id, titulo, vence: null, desde: null, base: null, baseUsada: 'compra', certeza: 'estimada',
    estado, diasRestantes: null, diasHabilesSinFeriados: false,
    accionDisponible: false, textoFecha: null, pregunta,
    norma: norma.id, cita: norma.cita, fuenteUrl: norma.fuenteUrl,
    supuestos: supuestos.slice(0, 3), avisoEl: null,
  };
}

// ---------------------------------------------------------------------------------------------
// México (LFPC): revocación art. 56, reclamación directa art. 93, garantía ofrecida art. 77
// ---------------------------------------------------------------------------------------------

const DIAS_HABILES_REVOCACION = 5;
const MESES_RECLAMO_DIRECTO = 2;
const DIAS_GARANTIA_MINIMA = 90;

export const reglaMexico: ReglaPais = (e, hoy, normas) => {
  const plazos: Plazo[] = [];

  // Revocación (art. 56): ventas a domicilio, mediatas o indirectas.
  const art56 = normas('mx-art56');
  const tituloRetracto = 'Arrepentirte de la compra';
  if (e.modalidad === 'presencial') {
    plazos.push(sinFecha('retracto', tituloRetracto, art56, 'no_aplica',
      ['Compraste en la tienda: la revocación es para compras a distancia.'], null));
  } else if (e.modalidad === 'desconocida') {
    plazos.push(sinFecha('retracto', tituloRetracto, art56, 'falta_dato', [], PREGUNTA_MODALIDAD));
  } else {
    const base = baseRevocacion(e);
    const supuestos = [SUPUESTO_SIN_FERIADOS];
    if (!base.confirmada) supuestos.push(SUPUESTO_DESDE_COMPRA);
    if (e.tipo === 'servicio') {
      supuestos.push('En servicios no aplica si se prestan a diez días hábiles o menos de la orden de compra.');
    }
    plazos.push(armar({
      id: 'retracto', titulo: tituloRetracto, norma: art56,
      vence: sumarDiasHabiles(base.desde, DIAS_HABILES_REVOCACION), base,
      certeza: base.confirmada ? 'confirmada' : 'estimada',
      diasHabilesSinFeriados: true, supuestos,
      pregunta: base.confirmada ? null : PREGUNTA_ENTREGA,
    }, hoy));
  }

  // Reclamación directa (art. 93): dos meses desde la recepción del producto.
  const art93 = normas('mx-art93');
  if (e.tipo === 'servicio') {
    plazos.push(sinFecha('reclamo_directo', 'Reclamar si falla', art93, 'no_aplica',
      ['La reclamación del artículo 93 se cuenta desde que recibes un producto.'], null));
  } else {
    const base = baseRecepcion(e);
    plazos.push(armar({
      id: 'reclamo_directo', titulo: 'Reclamar si falla', norma: art93,
      vence: sumarMeses(base.desde, MESES_RECLAMO_DIRECTO), base,
      certeza: base.confirmada ? 'confirmada' : 'estimada',
      diasHabilesSinFeriados: false,
      supuestos: base.confirmada ? [] : [SUPUESTO_DESDE_COMPRA],
      pregunta: base.confirmada ? null : PREGUNTA_ENTREGA,
    }, hoy));
  }

  // Garantía ofrecida (art. 77): solo si consta que se ofreció.
  const conDuracion = e.garantiaMeses != null && e.garantiaMeses > 0;
  if (conDuracion || e.ofrecidoConGarantia) {
    const art77 = normas('mx-art77');
    const base = baseRecepcion(e);
    const minimo = sumarDias(base.desde, DIAS_GARANTIA_MINIMA);
    const real = conDuracion ? sumarMeses(base.desde, e.garantiaMeses as number) : null;
    const usaReal = real !== null && real >= minimo;
    const supuestos: string[] = [];
    if (!usaReal) supuestos.push('Es el mínimo que fija la ley: tu garantía puede durar más. Revisa la póliza.');
    if (!base.confirmada) supuestos.push(SUPUESTO_DESDE_COMPRA);
    plazos.push(armar({
      id: 'garantia_ofrecida', titulo: 'Garantía del producto', norma: art77,
      vence: usaReal ? real : minimo, base,
      certeza: !usaReal ? 'minimo_legal' : base.confirmada ? 'confirmada' : 'estimada',
      diasHabilesSinFeriados: false, supuestos,
      pregunta: base.confirmada ? null : PREGUNTA_ENTREGA,
    }, hoy));
  }

  return plazos;
};

// ---------------------------------------------------------------------------------------------
// Chile (Ley 19.496): R11 lo deja sin fechas hasta modelar elegibilidad, exclusiones y plazos
// por remedio. Para encenderlo: escribir su `ReglaPais`, registrarla en REGLAS y agregar 'CL'
// a `paisesConFechas` (variable PLAZOS_PAISES). Mientras tanto, pasos generales sin fechas.
// ---------------------------------------------------------------------------------------------

export const REGLAS: Readonly<Record<PaisPlazos, ReglaPais | null>> = {
  MX: reglaMexico,
  CL: null,
};

function pasosChile(normas: BuscarNorma): PasoGeneral[] {
  const paso = (texto: string, id: string | null): PasoGeneral => {
    if (!id) return { texto, norma: null, cita: null, fuenteUrl: null };
    const n = normas(id);
    return { texto, norma: n.id, cita: n.cita, fuenteUrl: n.fuenteUrl };
  };
  return [
    paso('Guarda tu boleta y el comprobante de despacho o de recepción del producto.', null),
    paso(
      'Si compraste a distancia, puede que tengas derecho a retractarte: el plazo se cuenta desde que recibes ' +
      'el producto y hay productos excluidos.', 'cl-art3bis'),
    paso(
      'Si el producto falla, la garantía legal te deja elegir entre reparación, cambio o devolución de lo pagado.',
      'cl-art20'),
    paso('Ese derecho se ejerce ante el vendedor dentro de un plazo que se cuenta desde que recibiste el producto.',
      'cl-art21'),
    paso('Escribe primero a la tienda. Si no responde, puedes hacer un reclamo ante el SERNAC.', null),
  ];
}

const PASOS_GENERALES: Readonly<Record<PaisPlazos, (normas: BuscarNorma) => PasoGeneral[]>> = {
  MX: () => [],
  CL: pasosChile,
};

// ---------------------------------------------------------------------------------------------
// Entrada
// ---------------------------------------------------------------------------------------------

export const PAISES_CON_FECHAS_POR_DEFECTO: readonly PaisPlazos[] = ['MX'];

/**
 * Plazos de una compra. Pura y determinista: misma entrada, mismo `hoy`, misma tabla → mismo
 * resultado. Lanza un error si falta en la tabla una norma que necesita (nunca inventa una).
 */
export function calcularPlazos(entrada: EntradaPlazos, hoy: Fecha, contexto: ContextoPlazos): ResultadoPlazos {
  validarFecha('hoy', hoy);
  validarFecha('fechaCompra', entrada.fechaCompra);
  validarFecha('fechaEntrega', entrada.fechaEntrega);
  validarFecha('fechaFirma', entrada.fechaFirma);
  if (entrada.garantiaMeses != null &&
      (!Number.isInteger(entrada.garantiaMeses) || entrada.garantiaMeses < 0 || entrada.garantiaMeses > 240)) {
    throw new Error(`calcularPlazos: garantiaMeses inválida (${entrada.garantiaMeses})`);
  }
  if (!(entrada.pais in REGLAS)) throw new Error(`calcularPlazos: país desconocido (${String(entrada.pais)})`);

  const buscar: BuscarNorma = id => {
    const n = contexto.normas.find(x => x.id === id);
    if (!n) throw new Error(`calcularPlazos: falta la norma ${id} en la tabla`);
    if (n.pais !== entrada.pais) throw new Error(`calcularPlazos: la norma ${id} es de otro país`);
    return n;
  };

  const encendidos = contexto.paisesConFechas ?? PAISES_CON_FECHAS_POR_DEFECTO;
  const regla = REGLAS[entrada.pais];
  if (!regla || !encendidos.includes(entrada.pais)) {
    return { pais: entrada.pais, fechasCalculadas: false, plazos: [], pasos: PASOS_GENERALES[entrada.pais](buscar) };
  }
  return { pais: entrada.pais, fechasCalculadas: true, plazos: regla(entrada, hoy, buscar), pasos: [] };
}

/** Ids de norma que el cálculo puede necesitar, por país (para comprobar la tabla). */
export const NORMAS_REQUERIDAS: Readonly<Record<PaisPlazos, readonly string[]>> = {
  MX: ['mx-art56', 'mx-art93', 'mx-art77'],
  CL: ['cl-art3bis', 'cl-art20', 'cl-art21'],
};
