// Módulo del tipo `vuelo` (07, R12, R16, R17). Registra su paso por el equipo y deja el caso listo
// para aprobar; no cierra la corrida ni envía correos: eso es del orquestador común y del Mensajero.
import {
  AnalisisDerecho, Boleta, ErrorReclamo, Hechos, parrafosCarta,
  type AgenteId, type CanalReclamo, type Carta, type Caso, type Fecha,
  type NormaVista, type RevisionCarta, type SituacionVuelo, type Vuelo,
} from '@/contracts';
import { NORMAS_VUELOS_MX } from '@/legal/vuelos.mx';
import { fechaCorta, fechaLarga, sumarDias } from '@/lib/fechas';
import { vuelosActivos } from '@/lib/env';
import { TIEMPOS } from '@/orchestrator/tiempos';
import type { ContextoTipo, ModuloTipo, ResultadoTipo } from '@/services/tipos/contrato';
import { moduloDefecto } from '@/services/tipos/defecto';
import { canalDeRespaldo } from '@/services/tipos/defecto/respaldos';
import { URL_AYUDA_AERO_DEMO, canalAeroDemo, esAeroDemo } from './aeroDemo';
import { calcularCompensacionVuelo } from './calcular';
import { aerolineaConocida } from './aerolineas';
import { cartaVuelo, conCifra, hechosDePlantilla, validarCartaVuelo } from './carta';
import { TEXTO_CAUSA, TEXTO_ELECCION, pideEleccion, preguntasVuelo, situacionParcial } from './datos';
import { escalamientoVuelo } from './escalamiento';
import { alcanceRuta, boletaDeLecturaPase, boletaSinDatosPersonales, clasificacionSinDatosPersonales, datosDelPase, paseDeOtraAerolinea, rutaNacional, type DatosPase } from './pase';
import { aCentavos, pesos, vistaCompensacion } from './vista';

const MS_DIA = 86_400_000;
/** 07 §4: el recordatorio va a 10 días naturales, el plazo de pago de la fracción X. */
export const DIAS_SEGUIMIENTO_VUELO = 10;
export const FUERA_DE_ALCANCE = 'Por ahora solo vemos vuelos nacionales en México. Te dejamos una carta simple.';
export const RUTA_SIN_CONFIRMAR = 'No pudimos confirmar que tu vuelo fuera dentro de México, así que no calculamos una cifra. Te dejamos una carta simple.';

/** Por qué no hay cálculo: vuelo internacional o ruta que no se pudo confirmar. */
export function motivoSinCalculo(v: Pick<Vuelo, 'origen' | 'destino'>): string {
  return alcanceRuta(v.origen, v.destino) === 'sin_confirmar' ? RUTA_SIN_CONFIRMAR : FUERA_DE_ALCANCE;
}

const corto = (texto: string, max: number) => (texto.length <= max ? texto : `${texto.slice(0, max - 1).trimEnd()}…`);
const dato = (etiqueta: string, valor: string) => ({ etiqueta: corto(etiqueta, 40), valor: corto(valor, 160) });

/** Hechos con la forma común: la aerolínea ocupa el lugar de la tienda y el vuelo, el del producto. */
export function hechosDeVuelo(v: Vuelo): Hechos {
  const s = v.situacion;
  const ruta = v.origen.includes('no indicado') ? '' : `, ${v.origen} → ${v.destino}`;
  return Hechos.parse({
    pais: 'MX', tienda: corto(v.aerolinea, 120), producto: corto(`Vuelo ${v.numero}${ruta}`, 160),
    precio: conCifra(v) ? v.precioBoleto : null, moneda: 'MXN', fechaCompra: v.fecha, fechaRecepcion: v.fecha,
    fechaRecepcionSupuesta: false, fechaFalla: v.fecha, folio: null, problema: 'otro',
    problemaDetalle: s ? corto(hechosDePlantilla(s, v.compensacion), 300) : 'Vuelo con problemas.',
    peticion: !s || s.eleccion === 'no_eligio' ? null : s.eleccion === 'reembolso' ? 'devolucion_dinero' : 'cambio',
    gestionesPrevias: null, ofrecidoConGarantia: null, discrepancias: [],
  });
}

/** Análisis con la forma común. Las normas son las del cálculo; nada de la ley del consumidor. */
export function derechoDeVuelo(v: Vuelo, hechos: Hechos, hoy: Fecha): AnalisisDerecho {
  const c = v.compensacion;
  if (!c) {
    return AnalisisDerecho.parse({
      escenario: 'fuera_de_alcance', motivoFueraDeAlcance: motivoSinCalculo(v), normaPrincipal: null, normasApoyo: [],
      fechaLimite: null, diasRestantes: null, opciones: [], peticionRecomendada: hechos.peticion ?? 'devolucion_dinero',
      explicacionSimple: motivoSinCalculo(v), advertencias: [], origen: 'reglas',
    });
  }
  const vista = vistaCompensacion(c, { causa: v.situacion?.causa ?? null, eleccion: v.situacion?.eleccion ?? null });
  const explicacion = vista.cifra
    ? `${vista.cifra.etiqueta} ${vista.cifra.monto} ${vista.cifra.complemento} ${vista.cifra.formula}.`
    : vista.explicacion ?? 'La carta pide la compensación que corresponda conforme al artículo 47 Bis.';
  return AnalisisDerecho.parse({
    // «dentro_de_plazo»: la fecha límite es el plazo de pago de la fracción X, contado desde la carta.
    escenario: 'dentro_de_plazo', motivoFueraDeAlcance: null,
    normaPrincipal: c.normas[0], normasApoyo: c.normas.slice(1, 4),
    fechaLimite: sumarDias(hoy, DIAS_SEGUIMIENTO_VUELO), diasRestantes: DIAS_SEGUIMIENTO_VUELO,
    opciones: [], peticionRecomendada: hechos.peticion ?? 'devolucion_dinero',
    explicacionSimple: corto(explicacion, 400),
    advertencias: [vista.condicion, ...c.avisos].filter((a): a is string => !!a).map(a => corto(a, 200)).slice(0, 3),
    origen: 'reglas',
  });
}

export function normasVistas(v: Vuelo): NormaVista[] {
  return (v.compensacion?.normas ?? []).flatMap(id => {
    const n = NORMAS_VUELOS_MX.find(x => x.id === id);
    return n ? [{ id, cita: n.cita, resumen: n.resumen, fuenteUrl: n.fuenteUrl }] : [];
  }).slice(0, 4);
}

/** Situación completa para el cálculo. Los datos faltantes ya se exigieron antes de la corrida. */
export function situacionCompleta(caso: Caso, pase: DatosPase, transcripcion: string | null): SituacionVuelo {
  const parcial = situacionParcial({ ...caso, relatoEscrito: caso.relatoEscrito ?? transcripcion });
  const precio = parcial.precioBoleto ?? pase.precioBoleto;
  if (parcial.tipo === null || (parcial.tipo === 'retraso' && parcial.minutosRetraso === null)) throw new ErrorReclamo('FALTA_DURACION_RETRASO');
  if (parcial.causa === null) throw new ErrorReclamo('FALTA_CAUSA');
  if (precio === null) throw new ErrorReclamo('FALTA_PRECIO_BOLETO');
  const eleccion = parcial.eleccion ?? 'no_eligio';
  if (eleccion === 'no_eligio' && pideEleccion(parcial)) throw new ErrorReclamo('FALTA_ELECCION');
  return {
    tipo: parcial.tipo, minutosRetraso: parcial.tipo === 'retraso' ? parcial.minutosRetraso : null,
    duracionRetraso: parcial.tipo === 'retraso' ? parcial.duracionRetraso : null,
    causa: parcial.causa, eleccion, precioBoleto: precio, parteNoRealizada: null,
  };
}

/** Vuelo con su cálculo. Fuera de México: sin cifra (EV-81). */
export type PaseConFecha = DatosPase & { fecha: Fecha };

export function vueloCalculado(pase: PaseConFecha, situacion: SituacionVuelo, precioOrigen: Vuelo['precioOrigen']): Vuelo {
  const nacional = rutaNacional(pase.origen, pase.destino);
  const r = calcularCompensacionVuelo(situacion, { paisOrigen: 'MX', paisDestino: nacional ? 'MX' : 'otro' });
  if (r.error && r.error.codigo !== 'VUELO_FUERA_DE_ALCANCE') throw new ErrorReclamo(r.error.codigo);
  // Se guarda solo lo que el contrato conoce: la vista deriva el resto de normas, tipo y tramo.
  const compensacion = r.compensacion ? {
    tramo: r.compensacion.tramo, normas: r.compensacion.normas, formula: r.compensacion.formula,
    avisos: r.compensacion.avisos, condicionada: r.compensacion.condicionada,
    conceptos: r.compensacion.conceptos.map(c => ({ tipo: c.tipo, porcentaje: c.porcentaje, monto: c.monto, base: c.base, texto: c.texto })),
  } : null;
  return {
    aerolinea: pase.aerolinea, numero: pase.numero, fecha: pase.fecha, origen: pase.origen, destino: pase.destino,
    precioBoleto: situacion.precioBoleto, precioOrigen, situacion, compensacion,
  };
}

/** Carta revisada: la del Redactor si pasa todo; si no, la plantilla. */
function cartaRevisada(vuelo: Vuelo, hechos: Hechos, hoy: Fecha, parrafo: string | null, aprobadaPorRevisor: boolean): { carta: Carta; usoRedactor: boolean } {
  // Cinturón (PR #89): pase lo que pase aguas arriba, la carta solo se dirige a una aerolínea de la lista de canales.
  if (!aerolineaConocida(vuelo.aerolinea)) throw new ErrorReclamo('BOLETA_ILEGIBLE');
  const conRedactor = parrafo && aprobadaPorRevisor ? cartaVuelo({ vuelo, hoy, version: 1, parrafoFalla: parrafo }) : null;
  if (conRedactor && validarCartaVuelo({ carta: conRedactor, vuelo, hechos }).length === 0) return { carta: conRedactor, usoRedactor: true };
  const plantilla = cartaVuelo({ vuelo, hoy, version: 1 });
  if (validarCartaVuelo({ carta: plantilla, vuelo, hechos }).length > 0) throw new ErrorReclamo('CARTA_NO_VALIDA');
  return { carta: plantilla, usoRedactor: false };
}

export async function procesarVuelo(caso: Caso, contexto: ContextoTipo): Promise<ResultadoTipo> {
  const { hoy, seguir, llamar, emitir, guardarParcial, insumos } = contexto;
  // EV-80: la clasificación se limpia antes de cualquier salida (bandera, FALTA_FECHA, errores de agentes):
  // el parcial es lo que se guarda si la corrida termina en error; el éxito la devuelve en cambios.
  if (caso.clasificacion) guardarParcial({ clasificacion: clasificacionSinDatosPersonales(caso.clasificacion) });
  if (!vuelosActivos() || (caso.pais ?? 'MX') !== 'MX') throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  const inicio = (agente: AgenteId, texto: string) => emitir({ tipo: 'agente.inicio', agente, texto: corto(texto, 120) });
  const paso = (agente: AgenteId, texto: string, herramienta: 'ver_imagen' | 'calcular_compensacion' | 'consultar_ley' | 'directorio' | 'escribir' | 'validar' | 'transcribir', enlace: string | null = null) =>
    emitir({ tipo: 'agente.paso', agente, texto: corto(texto, 160), herramienta, enlace });
  const resultado = (agente: AgenteId, texto: string, datos: { etiqueta: string; valor: string }[] = []) =>
    emitir({ tipo: 'agente.resultado', agente, texto: corto(texto, 200), datos: datos.slice(0, 6) });
  const mensaje = (de: AgenteId, para: AgenteId, texto: string) => emitir({ tipo: 'agente.mensaje', de, para, texto: corto(texto, 240) });
  const aviso = (agente: AgenteId, texto: string) => emitir({ tipo: 'agente.error', agente, texto: corto(texto, 200), seRecupera: true });

  // --- 1. Lector ∥ Escucha ----------------------------------------------------------------------
  const imagen = insumos.imagen;
  const audio = caso.tieneAudio ? insumos.audio : null;
  await inicio('lector', 'Leyendo tu pase de abordar');
  await inicio('escucha', 'Entendiendo lo que contaste');
  // Lectura propia del pase (prompt y esquema de vuelo); el Lector común solo queda para los dobles sin ella.
  const leyendo = imagen
    ? llamar('lector', TIEMPOS.lector, a => (a.lectorPase
      ? a.lectorPase({ imagen }).then(boletaDeLecturaPase)
      : a.lector({ imagen, pais: 'MX' }))).then(b => Boleta.parse(b))
    : Promise.reject(new Error('Sin imagen'));
  const escuchando = audio
    ? llamar('escucha', TIEMPOS.escucha, a => a.escucha({ audio, relatoEscrito: caso.relatoEscrito, pais: 'MX' }))
    : Promise.resolve(null);
  const [rLector, rEscucha] = await Promise.allSettled([leyendo, escuchando]);
  seguir();
  if (caso.tieneAudio) await contexto.descartarAudio().catch(() => {});
  const boleta = rLector.status === 'fulfilled' ? rLector.value : null;
  const transcripcion = rEscucha.status === 'fulfilled' ? rEscucha.value?.transcripcion ?? null : null;
  const relato = caso.relatoEscrito ?? transcripcion ?? insumos.transcripcionRecuperada();
  // La evidencia del vuelo sale solo de la lectura del pase (revisión del PR #92): sin un pase leído con evidencia
  // (p. ej., la foto es un ticket de tienda o el lector dice que no es un pase) no hay carta ni cifra, diga lo que
  // diga la clasificación: se pide la foto del pase. Cinturón: la aerolínea tiene que estar en la lista de canales.
  const leido = datosDelPase({ boleta, relato, hoy, fechaRespondida: caso.respuestas.fechaVuelo ?? null });
  if (!leido || !aerolineaConocida(leido.aerolinea)) {
    // Un pase bien leído de otra aerolínea (lo dice la lectura del pase, no el clasificador) no es una foto
    // ilegible: ese camino aún no está disponible.
    throw new ErrorReclamo(paseDeOtraAerolinea(boleta) ? 'CAMINO_NO_DISPONIBLE' : 'BOLETA_ILEGIBLE');
  }
  // EV-80: la clasificación limpia lleva la aerolínea y el número de la lectura del pase (nunca del resumen del
  // clasificador); se guarda antes de FALTA_FECHA para que la pregunta de la fecha muestre de qué vuelo se trata.
  const clasificacion = caso.clasificacion ? clasificacionSinDatosPersonales(caso.clasificacion, leido) : null;
  if (clasificacion) guardarParcial({ clasificacion });
  // Sin la fecha del vuelo en el pase, el relato ni la respuesta de la persona no se inventa una (ni se usa la de hoy).
  if (leido.fecha === null) throw new ErrorReclamo('FALTA_FECHA');
  const pase: PaseConFecha = { ...leido, fecha: leido.fecha };
  // EV-80: solo se guarda una boleta sin clave de reservación, observaciones ni nombres.
  if (boleta) guardarParcial({ boleta: boletaSinDatosPersonales(boleta, pase) });
  await resultado('lector', 'Pase de abordar leído', [
    dato('Aerolínea', pase.aerolinea), dato('Vuelo', pase.numero), dato('Fecha', fechaCorta(pase.fecha)),
    dato('Ruta', `${pase.origen} → ${pase.destino}`),
  ]);

  // --- 2. Coordinador: junta pase, relato y respuestas ------------------------------------------
  const situacion = situacionCompleta(caso, pase, transcripcion);
  await resultado('escucha', situacion.tipo === 'cancelacion' ? 'Tu vuelo se canceló' : 'Tu vuelo se retrasó', [
    dato('Causa que te dieron', TEXTO_CAUSA[situacion.causa]),
    ...(situacion.eleccion !== 'no_eligio' ? [dato('Prefieres', TEXTO_ELECCION[situacion.eleccion])] : []),
  ]);
  const precioOrigen: Vuelo['precioOrigen'] = caso.respuestas.precioBoleto !== undefined ? 'persona' : 'documento';
  await mensaje('coordinador', 'derechos', `Vuelo ${pase.numero} del ${fechaLarga(pase.fecha)}. ${situacion.tipo === 'cancelacion' ? 'Cancelado' : 'Retrasado'}. Causa informada: ${TEXTO_CAUSA[situacion.causa]}.`);

  // --- 3. Derechos: el cálculo es código --------------------------------------------------------
  await inicio('derechos', 'Revisando la Ley de Aviación Civil');
  await paso('derechos', 'Consultando el artículo 47 Bis de la Ley de Aviación Civil', 'consultar_ley');
  const vuelo = vueloCalculado(pase, situacion, precioOrigen);
  const c = vuelo.compensacion;
  const vista = c ? vistaCompensacion(c, situacion) : null;
  const principal = c?.conceptos.find(x => x.porcentaje !== null && x.monto !== null);
  if (principal?.base != null) {
    await paso('derechos', `Calculando: ${principal.porcentaje === 7.5 ? '7,5' : principal.porcentaje} % de ${pesos(aCentavos(principal.base))}`, 'calcular_compensacion');
  }
  await resultado('derechos', vista?.cifra ? `${vista.cifra.etiqueta} ${vista.cifra.monto}` : vista?.explicacion ?? motivoSinCalculo(vuelo), [
    ...(vista?.cifra ? [dato('Fórmula', vista.cifra.formula)] : []),
    ...(vista?.fundamentos[0] ? [dato('Ley', vista.fundamentos[0].titulo)] : []),
  ]);
  const hechos = hechosDeVuelo(vuelo);
  const derecho = derechoDeVuelo(vuelo, hechos, hoy);
  guardarParcial({ vuelo, hechos, derecho, normas: normasVistas(vuelo) });

  // --- 4. Detective -----------------------------------------------------------------------------
  await mensaje('coordinador', 'detective', `Necesito el canal oficial de reclamos de ${corto(vuelo.aerolinea, 80)}.`);
  await inicio('detective', 'Buscando dónde reclamar');
  let canal: CanalReclamo;
  if (esAeroDemo(vuelo.aerolinea)) {
    await paso('detective', 'Consultando el directorio: Aero Demo publica su canal de reclamos', 'directorio', URL_AYUDA_AERO_DEMO);
    canal = canalAeroDemo();
  } else {
    try {
      canal = await llamar('detective', TIEMPOS.detective, a => a.detective({ tienda: vuelo.aerolinea, razonSocial: null, pais: 'MX' }));
    } catch {
      await aviso('detective', 'No encontré el canal a tiempo. Te dejamos la carta lista para descargar.');
      canal = canalDeRespaldo(vuelo.aerolinea, 'MX');
    }
  }
  seguir();
  await resultado('detective', canal.tipo === 'correo' ? 'Encontré dónde reclamar' : 'No encontré un correo de reclamos', [
    ...(canal.nombreCanal ? [dato('Canal', canal.nombreCanal)] : []),
  ]);

  // --- 5. Redactor y Revisor --------------------------------------------------------------------
  await inicio('redactor', 'Escribiendo tu carta');
  // Revisión PR #78: un párrafo libre puede afirmar hechos que no están en los insumos y ningún filtro de
  // palabras prueba su fidelidad. Hasta tener esa validación, los hechos de la carta son los de la plantilla.
  const parrafo: string | null = null;
  await paso('redactor', 'Los hechos van tal como los contaste; la cifra, la fórmula y la ley, como las calculó el código', 'escribir');
  await inicio('revisor', 'Revisando la carta');
  let aprobada = true;
  if (parrafo) {
    try {
      const borrador = cartaVuelo({ vuelo, hoy, version: 1, parrafoFalla: parrafo });
      const revision: RevisionCarta = await llamar('revisor', TIEMPOS.revisor, a => a.revisor({ carta: borrador, hechos, normas: [] }));
      aprobada = revision.aprobada;
    } catch {
      aprobada = false;
    }
  }
  const { carta, usoRedactor } = cartaRevisada(vuelo, hechos, hoy, parrafo, aprobada);
  await paso('revisor', vista?.cifra ? `La cifra coincide con el cálculo: ${vista.cifra.monto}` : 'La carta no lleva cifras', 'validar');
  await resultado('revisor', usoRedactor ? 'Carta revisada' : 'Carta estándar revisada', [
    dato('Vuelo y fecha', `${vuelo.numero} · ${fechaCorta(vuelo.fecha)}`),
    ...(vista?.cifra ? [dato('Cifra', `no inferior a ${vista.cifra.monto}`)] : []),
  ]);

  const listo: Caso = { ...caso, vuelo, hechos, derecho, canal, carta };
  return {
    estado: 'listo_para_aprobar',
    cambios: {
      vuelo, hechos, derecho, normas: normasVistas(vuelo), canal, carta,
      ...(clasificacion ? { clasificacion } : {}),
      revision: { aprobada: true, problemas: [], indicaciones: null },
      escalamiento: moduloVuelo.escalamiento(listo, hoy),
    },
  };
}

function exigirVuelo(caso: Caso): { vuelo: Vuelo; hechos: Hechos } {
  if (!caso.vuelo?.situacion) throw new ErrorReclamo('ESTADO_INVALIDO');
  return { vuelo: caso.vuelo, hechos: caso.hechos ?? hechosDeVuelo(caso.vuelo) };
}

export const moduloVuelo: ModuloTipo = {
  tipo: 'vuelo',
  // El cierre pide respuesta en los mismos 10 días naturales que la fracción X da para pagar (PR #83).
  plazoRespuesta: { dias: DIAS_SEGUIMIENTO_VUELO, unidad: 'naturales' },
  datosFaltantes: caso => preguntasVuelo(caso),
  procesar: procesarVuelo,
  validarCarta: caso => validarCartaVuelo(caso),
  cartaDePlantilla(caso, entrada) {
    const { vuelo } = exigirVuelo(caso);
    return cartaVuelo({ vuelo, hoy: entrada.hoy, version: entrada.version });
  },
  documento(caso, carta) {
    const { vuelo } = exigirVuelo(caso);
    const s = vuelo.situacion!;
    const vista = vuelo.compensacion ? vistaCompensacion(vuelo.compensacion, s) : null;
    return {
      titulo: 'Reclamo por vuelo', tituloDatos: 'DATOS DEL VUELO',
      filas: [
        ['Aerolínea', vuelo.aerolinea], ['Vuelo', vuelo.numero], ['Fecha', fechaLarga(vuelo.fecha)],
        ['Ruta', `${vuelo.origen} → ${vuelo.destino}`], ['Qué pasó', s.tipo === 'cancelacion' ? 'Cancelado' : 'Retrasado'],
        ...(vuelo.precioBoleto !== null && conCifra(vuelo) ? [['Precio del boleto', pesos(aCentavos(vuelo.precioBoleto))] as [string, string]] : []),
        ...(vista?.cifra ? [['Cálculo', vista.cifra.formula] as [string, string]] : []),
      ],
      parrafos: parrafosCarta(carta),
    };
  },
  avisos(caso, entrada) {
    const programadoPara = new Date(entrada.ahora.getTime() + (entrada.segundosSeguimiento
      ? entrada.segundosSeguimiento * 1000 : DIAS_SEGUIMIENTO_VUELO * MS_DIA));
    if (!caso.persona) return { programadoPara, correo: null };
    const aerolinea = caso.vuelo?.aerolinea ?? caso.hechos?.tienda ?? 'la aerolínea';
    const enlace = `${entrada.urlBase.replace(/\/+$/, '')}/caso/${caso.id}`;
    const texto = [
      `Hola, ${caso.persona.nombre}. Hace ${DIAS_SEGUIMIENTO_VUELO} días enviamos tu reclamo a ${aerolinea}. La ley establece un máximo de diez días naturales para pagar la indemnización. Revisa tu correo: ¿te respondieron?`,
      `Abrir mi reclamo: ${enlace}`,
      'Si no te respondieron, te dejamos lista la queja ante Profeco y los pasos; la presentas tú.',
    ].join('\n\n');
    return { programadoPara, correo: { asunto: `Hoy toca revisar tu reclamo a ${aerolinea}`, texto } };
  },
  resumen: (caso, urlBase) => moduloDefecto.resumen(caso, urlBase),
  escalamiento(caso, hoy, respuesta) {
    const { vuelo, hechos } = exigirVuelo(caso);
    return escalamientoVuelo({ vuelo, hechos, nombre: caso.persona?.nombre ?? '[Tu nombre]', hoy, respuesta });
  },
};
