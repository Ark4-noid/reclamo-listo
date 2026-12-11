import type { Certeza, Pais } from '@/contracts';
import { BASE_MX } from '@/legal/base.mx';
import { NORMAS_COBROS } from '@/legal/cobros';
import {
  BASE_RESTITUCION, TIPO_OPERACION, type ContextoPlazosCobro, type EntradaPlazosCobro,
  type FundamentoCobro, type NormaCobro, type PlazoCobro, type PlazosCobro, type ResultadoPlazosCobro,
} from './tipos';
import { campos, error, fechaValida, objeto, propia, sumarBancarios, sumarDias, textoSeguro } from './validacion';

const PAISES = { MX: true, CL: true } as const;
const VIAS = { comercio: true, banco: true } as const;
const IDS_NORMA = {
  'mx-art7': true, 'cl-art12': true,
  'mx-ltosf23-plazo': true, 'mx-ltosf23-dictamen': true, 'mx-ltosf23-buro': true,
  'cl-ley20009-aviso': true, 'cl-ley20009-respaldo': true, 'cl-ley20009-restitucion': true,
} as const;
const FECHAS = ['fechaOperacion', 'fechaCorte', 'fechaConocimiento', 'fechaAviso', 'fechaReclamo', 'fechaDanoPatrimonial', 'fechaRespaldo'] as const;
const CAMPOS = ['pais', 'via', ...FECHAS, 'baseRestitucion', 'tipoOperacion', 'superaUmbral', 'operacionExtranjera'];
const SUSPENSION = 'Podrías no estar obligado a pagar el cargo objetado mientras se resuelve, si corresponde a los cargos que determine la Condusef; confírmalo al presentar tu solicitud.';
const SALVEDAD_RESTITUCION = 'Sujeto al respaldo de la denuncia y a la suspensión de cualquier monto del art. 5 bis, con antecedentes suficientes de dolo o culpa grave; el emisor debe pedir autorización judicial dentro de tres días hábiles.';

function fuenteOficial(valor: unknown, pais: unknown): boolean {
  if (typeof valor !== 'string' || !URL.canParse(valor)) return false;
  const url = new URL(valor);
  return url.protocol === 'https:' && !url.username && !url.password &&
    (pais === 'CL' ? ['www.bcn.cl', 'bcn.cl'].includes(url.hostname) : url.hostname.endsWith('.gob.mx'));
}

/** Dates and country switches are explicit; there is no ambient clock or environment. */
export function calcularPlazosCobro(entrada: unknown, hoy: string, contexto: ContextoPlazosCobro = {}): ResultadoPlazosCobro {
  const fallar = (codigo: string, campo: string, mensaje: string): ResultadoPlazosCobro =>
    ({ resultado: null, error: error(codigo, campo, mensaje) });
  if (!fechaValida(hoy)) return fallar('FECHA_INVALIDA', 'hoy', 'Indica hoy como una fecha AAAA-MM-DD válida.');
  if (!objeto(entrada)) return fallar('DATO_INVALIDO', 'entrada', 'Indica los datos del cobro.');
  const extra = campos(entrada, CAMPOS);
  if (extra) return { resultado: null, error: extra };
  if (!propia(PAISES, entrada.pais)) return fallar('PAIS_NO_VALIDO', 'pais', 'El país debe ser MX o CL.');
  if (!propia(VIAS, entrada.via)) return fallar('DATO_INVALIDO', 'via', 'La vía debe ser comercio o banco.');
  if (!objeto(contexto)) return fallar('DATO_INVALIDO', 'contexto', 'Indica un contexto válido.');
  const extraContexto = campos(contexto, ['paisesHabilitados', 'normas', 'feriadosBancarios', 'calendarioBancarioCompleto']);
  if (extraContexto) return { resultado: null, error: extraContexto };
  const habilitados = contexto.paisesHabilitados === undefined ? COBROS_PAISES_POR_DEFECTO : contexto.paisesHabilitados;
  if (!Array.isArray(habilitados) || habilitados.some(p => !propia(PAISES, p))) {
    return fallar('PAIS_NO_VALIDO', 'paisesHabilitados', 'Habilita solo países MX o CL.');
  }
  // Disabled countries never produce dates, even if more input is needed.
  if (!habilitados.includes(entrada.pais)) return fallar('CAMINO_NO_DISPONIBLE', 'pais', 'El camino de cobros no está disponible para este país.');
  for (const campo of FECHAS) {
    const fecha = entrada[campo];
    if (campo !== 'fechaOperacion' && fecha === undefined) continue;
    if (!fechaValida(fecha)) return fallar('FECHA_INVALIDA', campo, 'Usa una fecha AAAA-MM-DD válida.');
    if (fecha > hoy) return fallar('FECHA_FUTURA', campo, 'La fecha no puede ser posterior a hoy.');
    if (campo !== 'fechaOperacion' && fechaValida(entrada.fechaOperacion) && fecha < entrada.fechaOperacion) {
      return fallar('FECHA_INCOHERENTE', campo, 'La fecha no puede ser anterior a la operación.');
    }
  }
  const pares = [['fechaConocimiento', 'fechaAviso'], ['fechaAviso', 'fechaReclamo'], ['fechaReclamo', 'fechaRespaldo']] as const;
  for (const [antes, despues] of pares) {
    if (typeof entrada[antes] === 'string' && typeof entrada[despues] === 'string' && entrada[antes] > entrada[despues]) {
      return fallar('FECHA_INCOHERENTE', despues, 'Revisa el orden de conocimiento, aviso, reclamo y respaldo.');
    }
  }
  if ((entrada.baseRestitucion !== undefined && !propia(BASE_RESTITUCION, entrada.baseRestitucion)) ||
    (entrada.tipoOperacion !== undefined && !propia(TIPO_OPERACION, entrada.tipoOperacion))) {
    return fallar('DATO_INVALIDO', 'tipoOperacion', 'Indica una base de restitución y un tipo de operación válidos.');
  }
  for (const campo of ['superaUmbral', 'operacionExtranjera'] as const) {
    if (entrada[campo] !== undefined && typeof entrada[campo] !== 'boolean') return fallar('DATO_INVALIDO', campo, 'Indica verdadero o falso.');
  }
  const feriados = contexto.feriadosBancarios === undefined ? [] : contexto.feriadosBancarios;
  if (!Array.isArray(feriados) || feriados.length > 1000 || feriados.some(f => !fechaValida(f)) ||
    (contexto.calendarioBancarioCompleto !== undefined && typeof contexto.calendarioBancarioCompleto !== 'boolean') ||
    (contexto.calendarioBancarioCompleto === true && contexto.feriadosBancarios === undefined)) {
    return fallar('DATO_INVALIDO', 'feriadosBancarios', 'Indica hasta 1000 feriados válidos y confirma si el calendario bancario está completo.');
  }
  const e = entrada as unknown as EntradaPlazosCobro;
  const adicionales = contexto.normas === undefined ? [] : contexto.normas;
  if (!Array.isArray(adicionales) || adicionales.length > 100 || adicionales.some(n => !objeto(n) ||
    campos(n, ['id', 'pais', 'cita', 'fuenteUrl']) !== null ||
    !propia(IDS_NORMA, n.id) || !propia(PAISES, n.pais) || !textoSeguro(n.cita, 300) ||
    !n.id.startsWith(n.pais.toLowerCase() + '-') || !fuenteOficial(n.fuenteUrl, n.pais))) {
    return fallar('NORMA_NO_DISPONIBLE', 'normas', 'Indica normas con país, cita y fuente oficial HTTPS.');
  }
  const normas: readonly NormaCobro[] = [...NORMAS_COBROS, ...BASE_MX, ...adicionales];
  const ids = e.via === 'comercio' ? [e.pais === 'MX' ? 'mx-art7' : 'cl-art12'] : e.pais === 'MX' ?
    ['mx-ltosf23-plazo', 'mx-ltosf23-dictamen', 'mx-ltosf23-buro'] :
    ['cl-ley20009-aviso', 'cl-ley20009-respaldo', 'cl-ley20009-restitucion'];
  const fundamentos: FundamentoCobro[] = [];
  for (const id of ids) {
    const n = normas.find(n => n.id === id && n.pais === e.pais);
    if (!n) return fallar('NORMA_NO_DISPONIBLE', 'normas', 'Falta una norma verificada para esta vía; solicítala al integrador.');
    fundamentos.push({ id: n.id, pais: n.pais, cita: n.cita, fuenteUrl: n.fuenteUrl, certeza: 'confirmada' });
  }
  const r: PlazosCobro = {
    pais: e.pais, via: e.via, plazos: [], fundamentos, pasos: [], suspensionPago: null,
    operacionesDesde: null, operacionIncluible: null, estadoRespaldo: 'sin_datos',
  };
  if (e.via === 'comercio') {
    r.pasos = [e.pais === 'MX' ? 'Pide la devolución al comercio; si no responde, prepara una queja ante Profeco.' :
      'Pide la devolución al comercio; si no responde, prepara un reclamo ante el SERNAC.'];
    return { resultado: r, error: null };
  }
  const plazo = (
    id: PlazoCobro['plazo'], fundamento: FundamentoCobro, desde: string | undefined,
    dias: number | null, unidad: PlazoCobro['unidad'], certeza: Certeza, texto: string, condiciones: string[] = [],
  ): PlazoCobro => {
    const vence = desde && dias !== null ? unidad === 'bancarios' ? sumarBancarios(desde, dias, feriados) : sumarDias(desde, dias) : null;
    const estimada = certeza === 'estimada';
    return { ...fundamento, plazo: id, desde: desde ?? null, vence, dias, unidad, certeza, texto,
      condiciones, estado: unidad === 'inmediata' ? 'urgente' : !vence ? 'falta_dato' :
        vence < hoy ? estimada ? 'pudo_terminar' : 'vencido' : vence === hoy ? 'ultimo_dia' : 'vigente' };
  };
  if (e.pais === 'MX') {
    const desde = e.fechaCorte ?? e.fechaOperacion;
    r.plazos.push(plazo('aclaracion', fundamentos[0]!, desde, 90, 'corridos', e.fechaCorte ? 'confirmada' : 'estimada',
      e.fechaCorte ? 'Pide la aclaración dentro de 90 días naturales desde la fecha de corte.' :
        'Estimación conservadora: 90 días desde la operación; sin fecha de corte esta estimación no cierra ninguna vía.',
      e.fechaCorte ? [] : ['Confirma la fecha de corte con tu banco.']));
    r.plazos.push(plazo('dictamen', fundamentos[1]!, e.fechaReclamo, e.operacionExtranjera ? 180 : 45, 'corridos',
      e.operacionExtranjera ? 'confirmada' : 'estimada', e.operacionExtranjera ?
        'Operación en el extranjero: hasta 180 días naturales desde la recepción de la solicitud.' :
        'El banco tiene un máximo de 45 días desde la recepción; la fecha mostrada es una estimación en días corridos.',
      e.operacionExtranjera ? [] : ['El artículo no precisa días naturales para los 45 días; confirma el cómputo con el banco.']));
    r.suspensionPago = SUSPENSION;
    r.pasos = ['Solicita la aclaración al banco por un medio que compruebe su recepción.',
      'Mientras se resuelve, el banco no puede reportar como vencida la cantidad en aclaración.',
      'Si no responde, podrías presentar una queja ante la Condusef; dejamos el texto y los pasos para que la presentes tú.'];
    return { resultado: r, error: null };
  }
  const certezaBancaria: Certeza = contexto.calendarioBancarioCompleto ? 'confirmada' : 'estimada';
  const calendario = certezaBancaria === 'estimada' ? ['Estimación: excluye sábados y domingos; el calendario de feriados bancarios no está confirmado.'] : [];
  r.pasos = ['Avisa a tu banco ahora y bloquea la tarjeta.', 'Guarda el código de recepción del aviso.',
    'La denuncia la presentas tú; entrega el respaldo al emisor.',
    'Si el emisor no responde, podrías presentar un reclamo ante la CMF o el SERNAC; lo presentas tú.'];
  r.plazos.push(plazo('aviso', fundamentos[0]!, e.fechaConocimiento, null, 'inmediata', 'confirmada',
    'Avisa al emisor tan pronto tomes conocimiento; no hay un plazo numérico en días.'));
  r.plazos.push(plazo('reclamo', fundamentos[0]!, e.fechaAviso, 30, 'bancarios', certezaBancaria,
    'Reclama dentro de 30 días hábiles bancarios desde el aviso; incluye operaciones de los 60 días corridos anteriores al aviso.', calendario));
  r.plazos.push(plazo('respaldo', fundamentos[1]!, e.fechaReclamo, 30, 'corridos', 'confirmada',
    'Entrega el respaldo de la denuncia antes del vencimiento de la restitución; sin respaldo durante 30 días corridos desde el reclamo se entiende que te retractas.',
    ['Si lo entregas tarde, el emisor retiene los fondos y tiene 24 horas desde que lo recibe; no se inventa una hora a partir de una fecha.', SALVEDAD_RESTITUCION]));
  const base = e.baseRestitucion === 'dano_patrimonial' ? e.fechaDanoPatrimonial : e.baseRestitucion === 'reclamo' ? e.fechaReclamo : undefined;
  const dias = e.tipoOperacion === undefined ? null : e.tipoOperacion === 'compra' ? 10 : 15;
  const restitucion = plazo('restitucion', fundamentos[2]!, base, dias, 'bancarios', 'estimada',
    'Hasta el monto que fija el reglamento vigente: 10 días hábiles bancarios, o 15 para avances o giros; siempre sujeto al respaldo y a la suspensión del art. 5 bis.',
    [...calendario, SALVEDAD_RESTITUCION, 'Confirma la base: fecha del reclamo o del daño patrimonial, y el tipo de operación.']);
  if (e.superaUmbral === undefined) {
    restitucion.vence = null;
    restitucion.estado = 'falta_dato';
    restitucion.condiciones.push('Confirma si el monto supera el umbral del reglamento vigente.');
  } else if (e.superaUmbral) {
    restitucion.texto = 'La fecha estimada corresponde solo a la parte hasta el monto que fija el reglamento vigente, sujeta al art. 5 bis; para el excedente hay siete días adicionales para restituir o demandar con antecedentes de dolo o culpa grave, sin devolución prometida en plazo fijo.';
  }
  r.plazos.push(restitucion);
  if (e.fechaAviso) {
    r.operacionesDesde = sumarDias(e.fechaAviso, -60);
    r.operacionIncluible = e.fechaOperacion >= r.operacionesDesde && e.fechaOperacion <= e.fechaAviso;
  }
  if (e.fechaRespaldo && restitucion.vence) {
    // A date alone cannot establish whether delivery preceded the expiry time on the same day.
    r.estadoRespaldo = e.fechaRespaldo < restitucion.vence ? 'a_tiempo' :
      e.fechaRespaldo > restitucion.vence ? 'tardio' : 'sin_datos';
    if (certezaBancaria === 'estimada') r.estadoRespaldo = 'sin_datos';
  } else if (!e.fechaRespaldo && e.fechaReclamo && sumarDias(e.fechaReclamo, 30) < hoy) r.estadoRespaldo = 'sin_respaldo';
  return { resultado: r, error: null };
}

export const COBROS_PAISES_POR_DEFECTO: readonly Pais[] = Object.freeze(['MX']);
