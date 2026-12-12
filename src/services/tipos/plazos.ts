// Módulo del tipo `plazos`: garantía y retracto (docs/spec/v2/06-garantia-retracto.md, con R8,
// R10 y R11 de 10-cambios-de-revision.md, que manda). Implementa `ModuloTipo` (R16).
//
// - Una foto basta: el Lector lee el ticket, el código calcula los plazos y la corrida termina en
//   `plazos_guardados`, sin carta, sin canal y sin persona.
// - «Arrepentirme» vuelve a correr el módulo: si el plazo de revocación sigue disponible arma la
//   carta estándar por plantilla (sin modelo) y termina en `listo_para_aprobar`; la persona la
//   aprueba como cualquier otra carta.
// - Solo México calcula fechas. Chile queda apagado (R11): responde «camino no disponible».
// - El módulo no cierra corridas ni envía correos: devuelve el resultado al integrador.
import {
  ErrorReclamo, type AnalisisDerecho, type Boleta, type CanalReclamo, type Carta, type Caso, type Escalamiento,
  type AgregadoPlazos, type Fecha, type Hechos, type NormaVista, type Pais, type Plazo, type ProblemaCarta, type ResumenCaso,
} from '@/contracts';
import { plazosActivos } from '@/lib/env';
import { PROFECO } from '@/legal/escalamiento.mx';
import { NORMAS_PLAZOS } from '@/legal/plazos';
import { diasEntre, fechaLarga, fechaSinAnio, hoyEn, instanteSeguimiento, montoConMoneda } from '@/lib/fechas';
import { PAISES } from '@/lib/paises';
import {
  PREGUNTA_MODALIDAD, calcularPlazos, type EntradaPlazos, type Modalidad, type PaisPlazos, type ResultadoPlazos,
} from '@/services/plazos/calcular';
import { NORMAS_TABLA } from '@/services/plazos/normas';
import { agregadoDesdeCaso, desdeAvisos, tienePlazosConFecha } from '@/services/plazos/agregado';
import { proximoAviso } from '@/services/plazos/avisos';
import type { DatoFaltante, DocumentoTipo, ModuloTipo, ResultadoTipo, TiemposEtapa } from './contrato';
import { conRespuestaEmpresa, textoEscalado } from './fraseRespuesta';

// ---------------------------------------------------------------------------------------------
// Configuración
// ---------------------------------------------------------------------------------------------

/** Topes de las etapas que usa este módulo (los mismos del orquestador común). */
export const TIEMPOS_PLAZOS: Readonly<Record<'lector' | 'detective', TiemposEtapa>> = {
  lector: { tope: 20_000, reserva: 60_000 },
  detective: { tope: 25_000, reserva: 30_000 },
};

/** Norma de la revocación por país. La carta de retracto cita esta y ninguna otra. */
export const NORMA_RETRACTO: Readonly<Record<Pais, 'mx-art56' | 'cl-art3bis'>> = { MX: 'mx-art56', CL: 'cl-art3bis' };

export const TEXTO_SOLO_GUARDADOS = 'Guardamos solo tus plazos. La foto y el relato ya se borraron.';
export const ADVERTENCIA_FLETE = 'El envío de vuelta y su seguro corren por tu cuenta.';
export const MARCA_NOMBRE = '[Tu nombre]';

/** R11 (`PLAZOS_PAISES`): se lee al usar, nunca al importar, para no romper el arranque. */
export function paisesConFechasDesdeEntorno(fuente: Record<string, string | undefined> = process.env): PaisPlazos[] {
  const lista = (fuente.PLAZOS_PAISES ?? 'MX').split(',').map(p => p.trim().toUpperCase())
    .filter((p): p is PaisPlazos => p === 'MX' || p === 'CL');
  return lista.length > 0 ? [...new Set(lista)] : ['MX'];
}

// ---------------------------------------------------------------------------------------------
// Lectura del caso
// ---------------------------------------------------------------------------------------------

/**
 * ¿La persona pidió arrepentirse? Mientras el contrato no tenga `respuestas.intencion` (pedido al
 * integrador), «Arrepentirme» se expresa con un relato en `respuestas.relato` o con la intención
 * que dedujo la Escucha. Leerlo así es tolerante: cuando llegue el campo, también se respeta.
 */
export function quiereArrepentirse(caso: Caso): boolean {
  const intencion = caso.respuestas.intencion;
  if (intencion === 'arrepentirse') return true;
  if (intencion === 'solo_guardar') return false;
  return Boolean(caso.respuestas.relato) || caso.relato?.intencion === 'arrepentirse';
}

function modalidadDe(caso: Caso): Modalidad {
  const canal = caso.respuestas.canalCompra ?? caso.boleta?.canalCompra;
  if (canal === 'a_distancia') return 'a_distancia';
  if (canal === 'tienda') return 'presencial';
  return 'desconocida';
}

const GARANTIA_ESCRITA = /garant[ií]a\s*(?:de\s*|por\s*|:\s*)?(\d{1,3})\s*(mes(?:es)?|años?|anos?)/i;

/** Duración de la garantía escrita en el ticket (EV-121): «Garantía 12 meses», «garantía de 1 año». */
export function garantiaEscritaMeses(boleta: Boleta | null): number | null {
  if (!boleta) return null;
  const textos = [boleta.observaciones ?? '', ...boleta.items.map(i => i.descripcion)];
  for (const t of textos) {
    const m = GARANTIA_ESCRITA.exec(t);
    if (!m) continue;
    const n = Number(m[1]);
    const meses = /^a/i.test(m[2] ?? '') ? n * 12 : n;
    if (meses > 0 && meses <= 240) return meses;
  }
  return null;
}

function paisDe(caso: Caso): Pais {
  return caso.pais ?? caso.boleta?.paisDetectado ?? caso.respuestas.pais ?? 'MX';
}

function fechaCompraDe(caso: Caso): Fecha | null {
  return caso.boleta?.fechaCompra ?? caso.hechos?.fechaCompra ?? caso.relato?.fechaCompraDicha ?? null;
}

/** La entrada del cálculo a partir de lo que ya se sabe. Null si no hay fecha de compra. */
export function entradaDeCaso(caso: Caso): EntradaPlazos | null {
  const fechaCompra = fechaCompraDe(caso);
  if (!fechaCompra) return null;
  const garantia = caso.respuestas.duracionGarantiaMeses ?? garantiaEscritaMeses(caso.boleta);
  return {
    pais: paisDe(caso),
    fechaCompra,
    fechaEntrega: caso.respuestas.fechaEntrega ?? caso.boleta?.fechaEntrega ?? caso.relato?.fechaRecepcionDicha ?? null,
    fechaFirma: caso.respuestas.fechaFirma ?? null,
    modalidad: modalidadDe(caso),
    tipo: 'producto',
    garantiaMeses: garantia,
    ofrecidoConGarantia: Boolean(caso.boleta?.mencionaGarantia || caso.boleta?.ofrecidoConGarantia || caso.relato?.ofrecidoConGarantia),
  };
}

export function calcularParaCaso(caso: Caso, hoy: Fecha, paises: readonly PaisPlazos[]): ResultadoPlazos | null {
  const entrada = entradaDeCaso(caso);
  if (!entrada) return null;
  return calcularPlazos(entrada, hoy, { normas: NORMAS_TABLA, paisesConFechas: paises });
}

function tiendaDe(caso: Caso): string {
  return (caso.hechos?.tienda ?? caso.boleta?.tienda ?? '').trim() || 'la tienda';
}

function productoDe(caso: Caso): string {
  return (caso.hechos?.producto ?? caso.boleta?.items[0]?.descripcion ?? caso.relato?.producto ?? '').trim() || 'tu compra';
}

const norma56 = () => {
  const n = NORMAS_PLAZOS.find(x => x.id === 'mx-art56');
  if (!n) throw new Error('plazos: falta mx-art56 en src/legal/plazos.ts');
  return n;
};

// ---------------------------------------------------------------------------------------------
// Piezas del camino de retracto
// ---------------------------------------------------------------------------------------------

export function plazoRetracto(caso: Caso): Plazo | null {
  return caso.plazos.find(p => p.id === 'retracto') ?? null;
}

/** R10: un plazo estimado o mínimo nunca oculta la acción; uno confirmado y vencido sí. */
export function retractoDisponible(p: Plazo | null): boolean {
  return p !== null && p.vence !== null && p.accionDisponible
    && (p.estado === 'vigente' || p.estado === 'por_vencer' || p.estado === 'pudo_terminar');
}

function hechosDeRetracto(caso: Caso, pais: Pais): Hechos {
  const b = caso.boleta;
  const fechaCompra = fechaCompraDe(caso) as Fecha;
  const entrega = caso.respuestas.fechaEntrega ?? b?.fechaEntrega ?? null;
  return {
    pais,
    tienda: tiendaDe(caso).slice(0, 120),
    producto: productoDe(caso).slice(0, 160),
    precio: b?.total ?? b?.items[0]?.precio ?? null,
    moneda: PAISES[pais].moneda,
    fechaCompra,
    fechaRecepcion: entrega ?? fechaCompra,
    fechaRecepcionSupuesta: entrega === null,
    fechaFalla: null,
    folio: b?.folio ?? null,
    problema: 'otro',
    problemaDetalle: 'Deseo revocar mi consentimiento respecto de esta compra a distancia.',
    peticion: 'devolucion_dinero',
    gestionesPrevias: null,
    ofrecidoConGarantia: b?.ofrecidoConGarantia ?? null,
    discrepancias: [],
  };
}

function derechoDeRetracto(p: Plazo, plazos: Plazo[], hoy: Fecha): AnalisisDerecho {
  const vence = p.vence as Fecha;
  return {
    escenario: 'retracto',
    motivoFueraDeAlcance: null,
    normaPrincipal: 'mx-art56',
    normasApoyo: [],
    fechaLimite: vence,
    diasRestantes: diasEntre(hoy, vence),
    opciones: ['devolucion_dinero'],
    peticionRecomendada: 'devolucion_dinero',
    explicacionSimple: 'Si compraste a distancia, la ley te deja revocar la compra dentro de cinco días hábiles desde que la recibiste.',
    advertencias: [ADVERTENCIA_FLETE, ...(p.certeza === 'confirmada' ? [] : ['La fecha es una estimación: no contamos feriados.'])],
    origen: 'reglas',
    plazos,
  };
}

function normaVista56(): NormaVista {
  const n = norma56();
  return { id: n.id, cita: n.cita, resumen: n.resumen, fuenteUrl: n.fuenteUrl };
}

const CANAL_NO_ENCONTRADO: CanalReclamo = {
  tipo: 'no_encontrado', correo: null, urlFormulario: null, nombreCanal: null, fuenteUrl: null, fuenteTitulo: null,
  verificado: false, origen: 'ninguno', descartados: [],
  notas: 'No encontramos el canal de devoluciones de la tienda. La carta sale igual al buzón de prueba.',
};

// ---------------------------------------------------------------------------------------------
// Carta estándar de retracto (plantilla, sin modelo)
// ---------------------------------------------------------------------------------------------

export const ASUNTO_RETRACTO = 'Revocación de compra a distancia';
export const PARRAFO_REVOCACION = 'Hice esta compra a distancia y, dentro del plazo que señala la ley, revoco mi consentimiento.';
export const PARRAFO_REVOCACION_ESTIMADA =
  'Hice esta compra a distancia y revoco mi consentimiento. Según mi cálculo, que no descuenta días feriados, '
  + 'estoy dentro del plazo que señala la ley.';

/**
 * R10: la carta no afirma más de lo que respalda el cálculo. Vigente y confirmado: «dentro del plazo».
 * Vigente pero estimado (los feriados solo alargan el plazo): lo dice como cálculo propio.
 * Pudo terminar: no afirma vigencia; pide a la tienda confirmar si la revocación procede.
 */
export function parrafoRevocacionDe(p: Plazo | null | undefined): string {
  if (p?.estado === 'pudo_terminar' && p.vence) {
    return `Hice esta compra a distancia y revoco mi consentimiento. Según mi cálculo, que no descuenta días feriados, `
      + `el plazo que señala la ley pudo terminar el ${fechaLarga(p.vence)}. Les pido confirmar si la revocación aún procede.`;
  }
  if (p && (p.certeza !== 'confirmada' || p.diasHabilesSinFeriados)) return PARRAFO_REVOCACION_ESTIMADA;
  return PARRAFO_REVOCACION;
}
export const PARRAFO_PETICION_RETRACTO =
  'Solicito el reintegro del precio pagado y que me indiquen cómo devolver el producto. ' +
  'Entiendo que el envío de vuelta y su seguro corren por mi cuenta.';

function bloqueCompraDe(h: Hechos): string {
  const partes = [`El ${fechaLarga(h.fechaCompra)} compré ${h.producto} en ${h.tienda}`];
  if (h.precio !== null) partes.push(`por ${montoConMoneda(h.precio, h.moneda)}`);
  let texto = partes.join(', ');
  if (h.folio) texto += ` (folio ${h.folio})`;
  texto += '.';
  if (!h.fechaRecepcionSupuesta) texto += ` Lo recibí el ${fechaLarga(h.fechaRecepcion)}.`;
  return texto.slice(0, 400);
}

function bloqueLeyDe(pais: Pais): string {
  const id = NORMA_RETRACTO[pais];
  const n = NORMAS_TABLA.find(x => x.id === id);
  if (!n) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  return `Con fundamento en el ${n.cita}, revoco mi consentimiento respecto de esta compra. Fuente: ${n.fuenteUrl}`;
}

// ---------------------------------------------------------------------------------------------
// Validación por reglas (Revisor del retracto)
// ---------------------------------------------------------------------------------------------

const PROHIBIDAS = [/perdiste/i, /fuera de plazo/i, /abogad[oa] ia/i, /presentamos tu queja/i];

function problema(tipo: ProblemaCarta['tipo'], detalle: string, fragmento: string | null = null): ProblemaCarta {
  return { tipo, detalle: detalle.slice(0, 240), fragmento: fragmento?.slice(0, 240) ?? null, origen: 'codigo' };
}

export function validarCartaRetracto(caso: Caso, hoy: Fecha): ProblemaCarta[] {
  const carta = caso.carta;
  if (!carta) return [problema('dato_incorrecto', 'No hay carta que validar.')];
  const pais = caso.pais ?? 'MX';
  const esperada = NORMA_RETRACTO[pais];
  const problemas: ProblemaCarta[] = [];

  // EV-70: solo la norma de revocación del país del caso.
  if (carta.normasCitadas.length !== 1 || carta.normasCitadas[0] !== esperada) {
    problemas.push(problema('cita_no_respaldada', `La carta de retracto cita solo ${esperada}.`, carta.normasCitadas.join(', ')));
  }
  const n = NORMAS_TABLA.find(x => x.id === esperada);
  if (!n || !carta.bloqueLey?.includes(n.cita) || !carta.bloqueLey.includes(n.fuenteUrl)) {
    problemas.push(problema('cita_no_respaldada', 'El artículo citado debe llevar su fuente.', carta.bloqueLey));
  }
  for (const otra of NORMAS_TABLA.filter(x => x.id !== esperada)) {
    const texto = `${carta.bloqueLey ?? ''} ${carta.parrafoFalla} ${carta.parrafoPeticion}`;
    if (texto.includes(otra.cita)) problemas.push(problema('cita_no_respaldada', `La carta no puede citar ${otra.id}.`, otra.cita));
  }

  // El plazo citado es el calculado, y la acción sigue disponible.
  const p = plazoRetracto(caso);
  if (carta.parrafoFalla !== parrafoRevocacionDe(p)) {
    problemas.push(problema('dato_contradictorio', 'La carta afirma una vigencia que el cálculo no respalda.', carta.parrafoFalla));
  }
  if (!retractoDisponible(p)) {
    problemas.push(problema('dato_incorrecto', 'El plazo de revocación no está disponible para esta compra.'));
  } else if (caso.derecho?.fechaLimite !== p?.vence) {
    problemas.push(problema('dato_contradictorio', 'La fecha límite no coincide con el plazo calculado.', caso.derecho?.fechaLimite ?? null));
  }

  // Fechas y montos contra el documento.
  if (caso.hechos) {
    const h = caso.hechos;
    if (caso.boleta?.fechaCompra && h.fechaCompra !== caso.boleta.fechaCompra) {
      problemas.push(problema('dato_contradictorio', 'La fecha de compra no coincide con el ticket.', h.fechaCompra));
    }
    if (caso.boleta?.total != null && h.precio !== null && Math.abs(h.precio - caso.boleta.total) > 0.005) {
      problemas.push(problema('dato_contradictorio', 'El monto no coincide con el ticket.', String(h.precio)));
    }
    if (carta.bloqueCompra !== bloqueCompraDe(h)) {
      problemas.push(problema('dato_incorrecto', 'Los datos de la compra no son los del ticket.', carta.bloqueCompra));
    }
  }
  if (carta.fecha > hoy) problemas.push(problema('dato_incorrecto', 'La carta no puede tener fecha futura.', carta.fecha));

  const todo = [carta.asunto, carta.bloqueCompra, carta.bloqueLey ?? '', carta.parrafoFalla, carta.parrafoPeticion].join(' ');
  for (const re of PROHIBIDAS) {
    const m = re.exec(todo);
    if (m) problemas.push(problema('tono', 'La carta usa un texto que no corresponde.', m[0]));
  }
  if (carta.origen !== 'plantilla') problemas.push(problema('dato_incorrecto', 'La carta de retracto es una plantilla.'));
  return problemas;
}

// ---------------------------------------------------------------------------------------------
// El módulo
// ---------------------------------------------------------------------------------------------

export type OpcionesModuloPlazos = {
  /** R11. Por defecto, `PLAZOS_PAISES` del entorno al momento de usarlo (MX). */
  paisesConFechas?: () => readonly PaisPlazos[];
  /** Bandera `PLAZOS`. Apagada, el módulo no calcula nada (EV-71). */
  activo?: () => boolean;
  /** PLAZOS_DEMO_SECONDS: adelanta el aviso de retracto. Por defecto, el entorno al usarlo. */
  segundosDemo?: () => number | undefined;
  /** Reloj del agregado (`actualizadoEn` y el primer aviso). El integrador lo reescribe al guardar. */
  ahora?: () => Date;
};

export function segundosDemoDesdeEntorno(fuente: Record<string, string | undefined> = process.env): number | undefined {
  const n = Number(fuente.PLAZOS_DEMO_SECONDS);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/**
 * R8: el agregado durable sobrevive al caso. Conserva correo y avisos de la versión anterior y
 * reprograma el próximo aviso. Un fallo del almacén no pierde los plazos del caso: se registra.
 */
/**
 * Agregado durable (R8) para que el integrador lo guarde al cerrar la corrida. El módulo no escribe:
 * correo, cambios y avisos se conservan tal como vienen en `insumos.plazosGuardados` (son de las rutas y del cron).
 */
export function planAgregadoDeCaso(
  caso: Caso, plazos: Plazo[], o: { ahora: Date; previo: AgregadoPlazos | null; segundosDemo?: number },
): NonNullable<ResultadoTipo['plazos']> | undefined {
  if (!tienePlazosConFecha(plazos)) return undefined;
  const agregado = agregadoDesdeCaso(caso, plazos, o.ahora, o.previo);
  return { agregado, proximoAviso: proximoAviso(agregado, { urlBase: '', segundosDemo: o.segundosDemo, desde: desdeAvisos(agregado) }) };
}

export function crearModuloPlazos(opciones: OpcionesModuloPlazos = {}): ModuloTipo {
  const paises = opciones.paisesConFechas ?? (() => paisesConFechasDesdeEntorno());
  const segundosDemo = opciones.segundosDemo ?? (() => segundosDemoDesdeEntorno());
  const activo = opciones.activo ?? (() => plazosActivos());
  const reloj = opciones.ahora ?? (() => new Date());

  const modulo: ModuloTipo = {
    tipo: 'plazos',

    datosFaltantes(caso): DatoFaltante[] {
      // Una foto basta para guardar los plazos. Para arrepentirse hay que saber cómo se compró.
      if (quiereArrepentirse(caso) && modalidadDe(caso) === 'desconocida' && caso.boleta !== null) {
        return [{ campo: 'canalCompra', pregunta: PREGUNTA_MODALIDAD }];
      }
      return [];
    },

    async procesar(caso, contexto): Promise<ResultadoTipo> {
      if (!activo()) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
      let actual = caso;
      const pais0 = paisDe(actual);
      if (!paises().includes(pais0)) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');

      // 1. El ticket. Una corrida nueva (por ejemplo «Arrepentirme») reutiliza lo ya leído.
      if (!actual.boleta) {
        contexto.seguir();
        const imagen = contexto.insumos.imagen;
        if (!imagen) throw new ErrorReclamo('DATOS_INVALIDOS');
        const boleta = await contexto.llamar('lector', TIEMPOS_PLAZOS.lector,
          equipo => equipo.lector({ imagen, pais: pais0 }));
        contexto.guardarParcial({ boleta });
        actual = { ...actual, boleta };
      }
      const pais = paisDe(actual);
      if (!paises().includes(pais)) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');

      // 2. Los plazos, por código.
      await contexto.emitir({ tipo: 'agente.paso', agente: 'derechos', texto: 'Calculando tus plazos', herramienta: 'calcular_plazo', enlace: null });
      const resultado = calcularParaCaso(actual, contexto.hoy, paises());
      if (!resultado || resultado.error || !resultado.fechasCalculadas) {
        // Sin fecha de compra legible o con un dato imposible: se guardan sin fechas y se pide otra foto.
        if (!resultado?.fechasCalculadas && resultado?.error === null) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
        return { estado: 'plazos_guardados', cambios: { pais, boleta: actual.boleta, plazos: [] } };
      }
      const plazos = resultado.plazos.slice(0, 4);
      await contexto.emitir({
        tipo: 'agente.resultado', agente: 'derechos', texto: 'Tus plazos están calculados',
        datos: plazos.filter(p => p.vence).slice(0, 6).map(p => ({ etiqueta: p.titulo.slice(0, 40), valor: (p.textoFecha ?? '').slice(0, 160) })),
      });
      actual = { ...actual, pais, plazos };
      const durable = planAgregadoDeCaso(actual, plazos, {
        ahora: reloj(), previo: contexto.insumos.plazosGuardados, segundosDemo: segundosDemo(),
      });

      // 3. Solo guardar, o un retracto que ya no está disponible (EV-68): sin carta.
      const retracto = plazoRetracto(actual);
      if (!quiereArrepentirse(actual) || !retractoDisponible(retracto) || pais !== 'MX') {
        return { estado: 'plazos_guardados', cambios: { pais, boleta: actual.boleta, plazos }, plazos: durable };
      }

      // 4. «Arrepentirme»: canal de devoluciones, carta de plantilla y escalamiento.
      const hechos = hechosDeRetracto(actual, pais);
      const derecho = derechoDeRetracto(retracto as Plazo, plazos, contexto.hoy);
      let canal = CANAL_NO_ENCONTRADO;
      try {
        contexto.seguir();
        canal = await contexto.llamar('detective', TIEMPOS_PLAZOS.detective,
          equipo => equipo.detective({ tienda: hechos.tienda, razonSocial: actual.boleta?.razonSocial ?? null, pais }));
      } catch (e) {
        if (e instanceof ErrorReclamo) throw e;
        canal = CANAL_NO_ENCONTRADO;
      }
      const conDatos: Caso = { ...actual, hechos, derecho, canal, normas: [normaVista56()] };
      const carta = modulo.cartaDePlantilla(conDatos, { hoy: contexto.hoy, version: (actual.carta?.version ?? 0) + 1, nombre: MARCA_NOMBRE });
      const conCarta: Caso = { ...conDatos, carta };
      const problemas = modulo.validarCarta(conCarta, contexto.hoy);
      if (problemas.length > 0) {
        const error = new ErrorReclamo('CARTA_NO_VALIDA');
        (error as ErrorReclamo & { problemas?: ProblemaCarta[] }).problemas = problemas;
        throw error;
      }
      return {
        estado: 'listo_para_aprobar',
        cambios: {
          pais, boleta: actual.boleta, plazos, hechos, derecho, canal, normas: conCarta.normas, carta,
          revision: { aprobada: true, problemas: [], indicaciones: null },
          escalamiento: modulo.escalamiento(conCarta, contexto.hoy),
        },
        plazos: durable,
      };
    },

    validarCarta: validarCartaRetracto,

    cartaDePlantilla(caso, { hoy, version }): Carta {
      const pais = caso.pais ?? 'MX';
      if (pais !== 'MX') throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
      const hechos = caso.hechos ?? hechosDeRetracto(caso, pais);
      const tienda = hechos.tienda;
      return {
        asunto: `${ASUNTO_RETRACTO} en ${tienda}`.length <= 120 ? `${ASUNTO_RETRACTO} en ${tienda}` : ASUNTO_RETRACTO,
        destinatario: (caso.canal?.nombreCanal ?? `Atención a clientes de ${tienda}`).slice(0, 160),
        bloqueCompra: bloqueCompraDe(hechos),
        bloqueLey: bloqueLeyDe(pais),
        parrafoFalla: parrafoRevocacionDe(plazoRetracto(caso)),
        parrafoPeticion: PARRAFO_PETICION_RETRACTO,
        plazoRespuestaDiasHabiles: 5,
        normasCitadas: [NORMA_RETRACTO[pais]],
        version,
        fecha: hoy,
        origen: 'plantilla',
      };
    },

    documento(caso, carta): DocumentoTipo {
      const h = caso.hechos;
      const filas: [string, string][] = [];
      if (h) {
        filas.push(['Tienda', h.tienda], ['Producto', h.producto], ['Fecha de compra', fechaLarga(h.fechaCompra)]);
        if (!h.fechaRecepcionSupuesta) filas.push(['Fecha de entrega', fechaLarga(h.fechaRecepcion)]);
        if (h.precio !== null) filas.push(['Monto', montoConMoneda(h.precio, h.moneda)]);
        if (h.folio) filas.push(['Folio', h.folio]);
      }
      return {
        titulo: 'Revocación de compra a distancia',
        tituloDatos: 'Datos de la compra',
        filas,
        parrafos: [carta.bloqueCompra, carta.parrafoFalla, carta.bloqueLey ?? '', carta.parrafoPeticion].filter(Boolean),
      };
    },

    avisos(caso, { ahora, urlBase, segundosSeguimiento }) {
      // Tras enviar la carta de retracto: el mismo seguimiento por página y correo que un reclamo.
      const pais = caso.pais ?? 'MX';
      const programadoPara = instanteSeguimiento(ahora, pais, segundosSeguimiento);
      const tienda = caso.hechos?.tienda ?? 'la tienda';
      const url = `${urlBase.replace(/\/+$/, '')}/caso/${caso.id}`;
      return {
        programadoPara,
        correo: {
          asunto: `¿Te respondió ${tienda}?`.slice(0, 120),
          texto: [
            `Hace unos días enviamos tu revocación de compra a ${tienda}.`,
            `Cuéntanos si te respondieron: ${url}`,
            'Este correo se envió a un buzón de prueba: es una demostración de Reclamo Listo.',
          ].join('\n\n'),
        },
      };
    },

    resumen(caso, urlBase): ResumenCaso {
      const textos: Partial<Record<Caso['estado'], string>> = {
        recibido: 'Recibido. Falta calcular tus plazos',
        procesando: 'Calculando tus plazos',
        plazos_guardados: 'Plazos guardados',
        listo_para_aprobar: 'Carta de revocación lista. Falta tu aprobación',
        enviado: 'Revocación enviada',
        toca_seguimiento: 'Toca revisar: ¿te respondieron?',
        resuelto: 'Resuelto',
        escalado: textoEscalado(caso),
        error: 'No pudimos calcularlos. Vuelve a intentarlo',
      };
      const proximo = caso.plazos.filter(p => p.vence && (p.estado === 'vigente' || p.estado === 'por_vencer'))
        .sort((a, b) => (a.vence as string).localeCompare(b.vence as string))[0];
      const estadoTexto = caso.estado === 'plazos_guardados' && proximo
        ? `${proximo.titulo}: ${proximo.certeza === 'minimo_legal' ? 'al menos hasta' : 'hasta'} el ${fechaSinAnio(proximo.vence as Fecha)}`
          + (proximo.certeza === 'estimada' || proximo.diasHabilesSinFeriados ? ' (estimación)' : '')
        : textos[caso.estado] ?? 'Plazos guardados';
      return {
        id: caso.id,
        estado: caso.estado,
        estadoTexto: estadoTexto.slice(0, 120),
        pais: caso.pais,
        tienda: caso.hechos?.tienda ?? caso.boleta?.tienda ?? null,
        producto: caso.hechos?.producto ?? caso.boleta?.items[0]?.descripcion ?? null,
        creadoEn: caso.creadoEn,
        enviadoEn: caso.envio?.enviadoEn ?? null,
        seguimientoEl: caso.seguimiento?.programadoPara ?? null,
        url: `${urlBase.replace(/\/+$/, '')}/caso/${caso.id}`,
      };
    },

    escalamiento(caso, hoy, respuesta): Escalamiento {
      const pais = caso.pais ?? 'MX';
      if (pais !== 'MX') throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
      const h = caso.hechos ?? hechosDeRetracto(caso, pais);
      const n = norma56();
      const texto = [
        `Mi nombre es ${caso.persona?.nombre.trim() || MARCA_NOMBRE}. Presento una queja contra ${h.tienda}.`,
        bloqueCompraDe(h),
        conRespuestaEmpresa(`Hice esta compra a distancia. El ${fechaLarga(hoy)} envié por escrito a la empresa la revocación de mi consentimiento`, respuesta),
        `Con base en el ${n.cita}, solicito el reintegro del precio pagado.`,
        PROFECO.marcadorDomicilio,
      ].join('\n\n');
      return {
        organismo: 'PROFECO',
        via: PROFECO.telefono.via,
        portalNombre: PROFECO.telefono.portalNombre,
        portalUrl: PROFECO.telefono.portalUrl,
        texto: texto.slice(0, 2500),
        documentos: [...PROFECO.documentos].slice(0, 6),
        pasos: [...PROFECO.telefono.pasos].slice(0, 6),
      };
    },
  };
  return modulo;
}

/** Hoy en el país del caso: lo usan las rutas que muestran plazos fuera de una corrida. */
export function hoyDelCaso(caso: Pick<Caso, 'pais'>, ahora: Date): Fecha {
  return hoyEn(caso.pais ?? 'MX', ahora);
}

export const moduloPlazos: ModuloTipo = crearModuloPlazos();
