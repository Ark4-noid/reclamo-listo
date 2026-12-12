import { PDFDocument } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Boleta, Caso, textoCarta, type Clasificacion, type RespuestasDatos } from '@/contracts';
import { casoEjemplo, crearContenedorFalso } from '@/fakes';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { crearClasificadorFalso } from '@/fakes/clasificadorFalso';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { crearMensajero } from '@/services/mensajero';
import { crearServicioPdf } from '@/services/pdf';
import { resumenDeCaso } from '@/services/resumen';
import { datosFaltantes, exigirDatosCompletos, obtenerModuloTipo } from '@/services/tipos';
import { bloqueLeyVuelo, validarCartaVuelo } from '@/services/vuelos/carta';
import { OPCIONES_DURACION, duracionDelRelato, leerMonto, minutosDelRelato, opcionDeMinutos, preguntasPendientes, preguntasVuelo, tipoDelRelato } from '@/services/vuelos/datos';
import { calcularCompensacionVuelo } from '@/services/vuelos/calcular';
import { moduloVuelo, vueloCalculado } from '@/services/vuelos/modulo';
import { datosDelPase, fechaDeTexto, numeroDeVuelo, rutaDeTexto, rutaNacional } from '@/services/vuelos/pase';
import { vistaCompensacion } from '@/services/vuelos/vista';
import type { Agentes } from '@/agents/tipos';
import type { LecturaPase } from '@/agents/lectorPase';

const T0 = Date.parse('2026-12-12T15:00:00.000Z');
const HOY = '2026-12-12';
const NOMBRE_PASE = 'MARIANA TORRES RUIZ';
const RESERVACION = 'XK7Q2P';
const persona = { nombre: 'Persona Demo', correo: 'persona.demo@ejemplo.test' };
const clasificacion: Clasificacion = {
  tipo: 'pase_abordar', confianza: 0.95, pais: 'MX', paisOrigen: 'documento', senales: ['Pase de abordar'],
  resumen: 'Pase de abordar de Aero Demo, vuelo AD 214',
};
/** Lo que un Lector podría devolver al leer un pase: con nombre y clave de reservación. */
const paseLeido: Boleta = {
  legible: true, tienda: 'Aero Demo', razonSocial: 'Aero Demo S.A. de C.V.', fechaCompra: '2026-12-05', fechaEntrega: null,
  folio: RESERVACION, moneda: 'MXN', total: null,
  items: [{ descripcion: `AD 214 MEX → GDL · Pasajero ${NOMBRE_PASE}`, precio: null }],
  mencionaGarantia: false, paisDetectado: 'MX', confianza: 'alta', observaciones: `Pasajero: ${NOMBRE_PASE}. Reservación ${RESERVACION}`,
};
/** Lectura por defecto de las corridas: un pase con evidencia (aerolínea, número y ruta) sin fecha, para que la
 * fecha salga del relato. La evidencia del vuelo sale solo de la lectura del pase (revisión del PR #92). */
const PASE_SIN_FECHA: Boleta = { ...paseLeido, fechaCompra: null };
const RELATO_RETRASO = 'Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre se retrasó muchísimo.';
const RELATO_CANCELADO = 'Aero Demo canceló mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre.';

beforeEach(() => { vi.stubEnv('VUELOS', '1'); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

async function corrida(relato: string, respuestas: RespuestasDatos, opciones: { lector?: Boleta; sinPersona?: boolean; redactor?: Agentes['redactor']; clasificacion?: Clasificacion; vuelos?: '0' | '1'; lectorPase?: LecturaPase } = {}) {
  const c = crearContenedorFalso({ ahora: () => new Date(T0), correoSilencioso: true, permitidos: [persona.correo], pausaMs: () => 0 });
  const repo = c.servicios.casos;
  const creado = await repo.crear({
    tipo: 'vuelo', persona: opciones.sinPersona ? null : persona, pais: 'MX', relatoEscrito: relato,
    boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null,
  });
  await repo.guardar(creado.id, { clasificacion: opciones.clasificacion ?? clasificacion });
  const caso = (await repo.leer(creado.id))!;
  const preguntas = datosFaltantes(caso, obtenerModuloTipo('vuelo'));
  await repo.guardarDatos(caso.id, { versionEsperada: 0, respuestas });
  const conDatos = (await repo.leer(caso.id))!;
  exigirDatosCompletos(conDatos, obtenerModuloTipo('vuelo'));
  if (opciones.vuelos) vi.stubEnv('VUELOS', opciones.vuelos);
  const inicio = await repo.iniciarCorrida(caso.id);
  if (inicio.resultado !== 'iniciada') throw new Error('No inició');
  const agentes: Agentes = { ...crearAgentesFalsos(conDatos), lector: async () => opciones.lector ?? PASE_SIN_FECHA, ...(opciones.lectorPase ? { lectorPase: async () => opciones.lectorPase! } : {}), ...(opciones.redactor ? { redactor: opciones.redactor } : {}) };
  await crearOrquestador(agentes, { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
  const final = (await repo.leer(caso.id))!;
  return { c, repo, preguntas, caso: final, eventos: await repo.leerEventos(caso.id, 0) };
}

describe('Datos que faltan (R17): una pregunta por pantalla', () => {
  it('EV-127: sin precio, duración, causa ni elección pide cuatro respuestas, en el orden de 07 §5', () => {
    const caso = { respuestas: {}, vuelo: null, relatoEscrito: RELATO_RETRASO };
    expect(preguntasVuelo(caso).map(p => p.campo)).toEqual(['precioBoleto', 'minutosRetraso', 'causa', 'eleccion']);
    expect(preguntasVuelo(caso)[0]!.pregunta).toBe('¿Cuánto pagaste por el boleto?');
  });

  it('la elección solo queda si la ley ofrece las opciones de la cancelación', () => {
    const caso = { respuestas: {}, vuelo: null, relatoEscrito: RELATO_RETRASO };
    expect(preguntasPendientes(caso, { precioBoleto: 1749, minutosRetraso: 180, tipoVuelo: 'retraso', causa: 'tecnica' })).toEqual([]);
    expect(preguntasPendientes(caso, { precioBoleto: 1749, minutosRetraso: 300, tipoVuelo: 'retraso', causa: 'tecnica' }).map(p => p.campo)).toEqual(['eleccion']);
    expect(preguntasPendientes({ ...caso, relatoEscrito: RELATO_CANCELADO }, { precioBoleto: 1749, causa: 'clima' })).toEqual([]);
  });

  it('una cancelación contada no pregunta la duración', () => {
    expect(preguntasVuelo({ respuestas: {}, vuelo: null, relatoEscrito: RELATO_CANCELADO }).map(p => p.campo))
      .toEqual(['precioBoleto', 'causa', 'eleccion']);
  });

  it.each([
    ['Me cancelaron el vuelo', 'cancelacion'], ['El vuelo se retrasó', 'retraso'], ['Hubo una demora larga', 'retraso'],
    ['Se retrasó y después lo cancelaron', null], ['Tuve un problema', null], [null, null],
  ] as const)('tipo del relato «%s» → %s', (texto, tipo) => {
    expect(tipoDelRelato(texto)).toBe(tipo);
  });

  it.each([
    ['se retrasó 3 horas', 180], ['una demora de 4 h y media', 270], ['esperamos 90 minutos', 90],
    ['2,5 horas de retraso', 150], ['5 de diciembre', null], ['mucho rato', null],
  ] as const)('minutos del relato «%s» → %s', (texto, minutos) => {
    expect(minutosDelRelato(texto)).toBe(minutos);
  });

  it.each([
    ['1,749.00', 1749], ['$1749', 1749], ['1749,50', 1749.5], ['  2,500 ', 2500], ['abc', null], ['0', null], ['1.2.3', null],
  ] as const)('monto «%s» → %s', (texto, valor) => {
    expect(leerMonto(texto)).toBe(valor);
  });
});

describe('Pase de abordar: datos del vuelo sin datos personales', () => {
  it('lee aerolínea, número, fecha y ruta de un pase', () => {
    expect(datosDelPase({ boleta: paseLeido, relato: null, hoy: HOY })).toEqual({
      aerolinea: 'Aero Demo', numero: 'AD 214', fecha: '2026-12-05', origen: 'Ciudad de México', destino: 'Guadalajara', precioBoleto: null,
    });
  });

  it('si lo leído no es un pase, no hay datos del vuelo: el relato no los completa (revisión del PR #92)', () => {
    const ticket = { ...paseLeido, tienda: 'Tienda Centro', total: 8999, items: [{ descripcion: 'Pantalla LED 55', precio: 8999 }] };
    expect(datosDelPase({ boleta: ticket, relato: RELATO_CANCELADO, hoy: HOY })).toBeNull();
    expect(datosDelPase({ boleta: null, relato: RELATO_CANCELADO, hoy: HOY })).toBeNull();
  });

  it.each([
    ['AD 214', 'AD 214'], ['vuelo Y4-1020', 'Y4 1020'], ['lo 5 de diciembre', null], ['nada', null],
  ] as const)('número de vuelo en «%s» → %s', (texto, numero) => {
    expect(numeroDeVuelo(texto)).toBe(numero);
  });

  it('rutas y fechas en texto', () => {
    expect(rutaDeTexto('MEX → GDL')).toEqual({ origen: 'Ciudad de México', destino: 'Guadalajara' });
    expect(rutaDeTexto('de Monterrey a Cancún')).toEqual({ origen: 'Monterrey', destino: 'Cancún' });
    expect(fechaDeTexto('el 28 de diciembre', HOY)).toBe('2025-12-28');
    expect(fechaDeTexto('el 31 de febrero', HOY)).toBeNull();
  });

  it('EV-81: un extremo fuera de México deja la ruta fuera de alcance', () => {
    expect(rutaNacional('Ciudad de México', 'Guadalajara')).toBe(true);
    expect(rutaNacional('Ciudad de México', 'Los Ángeles')).toBe(false);
    expect(rutaNacional('MEX', 'LAX')).toBe(false);
  });
});

describe('Recorrido con el orquestador real y agentes de prueba', () => {
  it('EV-73 · EV-78 · EV-127: cuatro respuestas, una corrida, cifra exacta y carta que pasa el revisor', async () => {
    const { caso, preguntas, eventos } = await corrida(RELATO_RETRASO,
      { precioBoleto: 1749, minutosRetraso: 300, tipoVuelo: 'retraso', causa: 'tecnica', eleccion: 'reembolso' }, { lector: paseLeido });
    expect(preguntas.map(p => p.campo)).toEqual(['precioBoleto', 'minutosRetraso', 'causa', 'eleccion']);
    expect(caso).toMatchObject({ estado: 'listo_para_aprobar', corridas: 1, enviosDatos: 1 });
    expect(caso.vuelo).toMatchObject({ aerolinea: 'Aero Demo', numero: 'AD 214', precioBoleto: 1749, precioOrigen: 'persona' });
    expect(caso.vuelo!.compensacion).toMatchObject({ tramo: 'mas_de_4h', condicionada: false });
    expect(caso.vuelo!.compensacion!.conceptos.map(c => c.monto)).toEqual([437.25, 1749]);
    const texto = textoCarta(caso.carta!);
    expect(texto).toContain('no inferior a $437.25');
    expect(texto).toContain('el reintegro de $1,749.00');
    expect(caso.carta!.bloqueLey).toContain('ordenjuridico.gob.mx');
    expect(caso.carta!.normasCitadas).toEqual(['mx-lac47bis-v-b', 'mx-lac47bis-vi', 'mx-lac47bis-pago']);
    expect(moduloVuelo.validarCarta(caso, HOY)).toEqual([]);
    expect(caso.canal).toMatchObject({ tipo: 'correo', origen: 'directorio' });
    expect(eventos.some(e => e.tipo === 'agente.paso' && e.texto === 'Calculando: 25 % de $1,749.00' && e.herramienta === 'calcular_compensacion')).toBe(true);
    expect(Caso.safeParse(caso).success).toBe(true);
  });

  it('EV-73: cancelación, causa técnica y reembolso; normas fr. VI y pago', async () => {
    const { caso } = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' });
    expect(caso.vuelo!.compensacion!.normas).toEqual(['mx-lac47bis-vi', 'mx-lac47bis-pago']);
    expect(caso.vuelo!.compensacion!.formula).toBe('25 % × $1,749.00 = $437.25');
    expect(caso.hechos).toMatchObject({ tienda: 'Aero Demo', producto: 'Vuelo AD 214, Ciudad de México → Guadalajara', folio: null });
  });

  it('EV-74: 3 h, descuento mínimo, nunca dinero', async () => {
    const { caso } = await corrida(RELATO_RETRASO, { precioBoleto: 1749, minutosRetraso: 180, tipoVuelo: 'retraso', causa: 'operacion' });
    const texto = textoCarta(caso.carta!);
    expect(texto).toContain('un descuento para un vuelo posterior al mismo destino no inferior a $131.18');
    expect(texto).not.toMatch(/te deben|en efectivo|pago de \$131/);
    const vista = vistaCompensacion(caso.vuelo!.compensacion!, caso.vuelo!.situacion!);
    expect(vista.cifra).toMatchObject({ monto: '$131.18', naturaleza: 'descuento_vuelo_posterior' });
    expect(vista.cifra!.complemento).toContain('no dinero');
  });

  it('EV-75: 5 h con vuelo sustituto, asistencia sin 25 %', async () => {
    const { caso } = await corrida(RELATO_RETRASO, { precioBoleto: 1749, minutosRetraso: 300, tipoVuelo: 'retraso', causa: 'tecnica', eleccion: 'vuelo_sustituto' });
    expect(caso.vuelo!.compensacion!.conceptos.every(c => c.monto === null)).toBe(true);
    // La cita de la ley menciona el 25 %; la petición no lo pide.
    expect(caso.carta!.parrafoPeticion).not.toMatch(/25 %|indemnización/);
    expect(caso.carta!.parrafoPeticion).toContain('primer vuelo disponible');
    expect(textoCarta(caso.carta!)).not.toContain('$');
  });

  it('EV-77: con clima no hay ningún monto en la carta, los hechos ni la vista', async () => {
    const { caso } = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'clima' });
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(textoCarta(caso.carta!)).not.toContain('$');
    expect(caso.hechos!.precio).toBeNull();
    expect(caso.derecho!.explicacionSimple).not.toContain('$');
    const vista = vistaCompensacion(caso.vuelo!.compensacion!, caso.vuelo!.situacion!);
    expect(vista.cifra).toBeNull();
    expect(vista.explicacion).toContain('cuando la causa es de la aerolínea');
    expect(caso.carta!.parrafoPeticion).toContain('la asistencia que corresponda');
  });

  it('EV-123: 240 minutos exactos, sin cifra y con la cita del artículo', async () => {
    // «4 horas exactas» como respuesta explícita de la persona: el relato solo («4 horas») ya no decide el borde.
    const { caso } = await corrida('Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre se retrasó 4 horas.', { precioBoleto: 1749, causa: 'tecnica', minutosRetraso: 240 });
    expect(caso.vuelo!.situacion!.minutosRetraso).toBe(240);
    expect(caso.vuelo!.situacion!.duracionRetraso).toEqual({ origen: 'respuesta', cota: 'exacta' });
    expect(caso.vuelo!.compensacion!.tramo).toBe('exactamente_4h');
    const texto = textoCarta(caso.carta!);
    expect(texto).not.toContain('$');
    expect(caso.carta!.parrafoPeticion).toContain('la compensación que corresponda conforme al artículo 47 Bis');
    expect(caso.carta!.bloqueLey).toContain('artículo 47 Bis');
  });

  it('EV-124: cancelación sin causa informada, cifra condicionada y la carta pide la causa', async () => {
    const { caso } = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'no_informada', eleccion: 'reembolso' });
    expect(caso.vuelo!.compensacion!.condicionada).toBe(true);
    expect(caso.carta!.parrafoPeticion).toMatch(/^Solicito que me informen por escrito la causa de la cancelación y, si la causa les es atribuible, el reintegro/);
    const vista = vistaCompensacion(caso.vuelo!.compensacion!, caso.vuelo!.situacion!);
    expect(vista.cifra!.etiqueta).toBe('Si la causa es de la aerolínea, podrías tener derecho a al menos');
    expect(vista.cifra!.formula).toBe('Si la causa es de la aerolínea: 25 % × $1,749.00 = $437.25');
  });

  it('EV-79: una carta con la cifra corrida en un centavo se rechaza', async () => {
    const { caso } = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' });
    const alterada = { ...caso.carta!, parrafoPeticion: caso.carta!.parrafoPeticion.replace('$437.25', '$437.26') };
    const problemas = validarCartaVuelo({ ...caso, carta: alterada });
    expect(problemas.map(p => p.tipo)).toContain('dato_incorrecto');
    expect(problemas.some(p => p.detalle.includes('$437.26'))).toBe(true);
  });

  it('EV-80: ni el nombre del pase ni la clave de reservación quedan guardados ni salen en el correo', async () => {
    const { caso, c, repo } = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' }, { lector: paseLeido });
    const mensajero = crearMensajero({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [persona.correo], urlBase: 'https://ejemplo.test' });
    const { caso: enviado } = await mensajero.aprobarYEnviar(caso.id, caso.carta!.version, c.servicios);
    const guardado = JSON.stringify(await repo.leer(caso.id));
    const correos = JSON.stringify(c.correo.enviados);
    for (const dato of [NOMBRE_PASE, 'MARIANA', RESERVACION]) {
      expect(guardado).not.toContain(dato);
      expect(correos).not.toContain(dato);
    }
    expect(enviado.estado).toBe('enviado');
  });

  it('EV-81: vuelo internacional, carta simple sin cifra ni normas', async () => {
    const { caso } = await corrida('Mi vuelo AD 900 de Ciudad de México a Los Angeles se canceló.', { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' },
      { lector: { ...paseLeido, items: [{ descripcion: 'AD 900 MEX → LAX', precio: null }] } });
    expect(caso.vuelo!.compensacion).toBeNull();
    expect(caso.derecho).toMatchObject({ escenario: 'fuera_de_alcance', normaPrincipal: null });
    expect(caso.carta!.normasCitadas).toEqual([]);
    expect(textoCarta(caso.carta!)).not.toContain('$');
    expect(caso.derecho!.motivoFueraDeAlcance).toContain('vuelos nacionales en México');
  });

  it('aprobar y enviar: PDF del vuelo, recordatorio a 10 días naturales y resumen sin datos personales', async () => {
    const { caso, c } = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' });
    const bytes = await crearServicioPdf().generar(caso);
    expect((await PDFDocument.load(bytes)).getTitle()).toBe('Reclamo por vuelo');
    const mensajero = crearMensajero({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [persona.correo], urlBase: 'https://ejemplo.test' });
    const { caso: enviado } = await mensajero.aprobarYEnviar(caso.id, caso.carta!.version, c.servicios);
    expect(enviado.estado).toBe('enviado');
    expect(enviado.seguimiento!.programadoPara).toBe(new Date(T0 + 10 * 86_400_000).toISOString());
    const carta = c.correo.enviados.find(e => e.claveIdempotencia.startsWith('correo:'))!;
    expect(carta.texto).toContain('no inferior a $437.25');
    const resumen = resumenDeCaso(enviado, 'https://ejemplo.test');
    expect(resumen).toMatchObject({ tienda: 'Aero Demo', producto: 'Vuelo AD 214, Ciudad de México → Guadalajara' });
    expect(enviado.escalamiento).toMatchObject({ organismo: 'PROFECO' });
    expect(enviado.escalamiento!.texto).toContain('Presento una queja contra Aero Demo');
    expect(enviado.escalamiento!.texto).toContain('no inferior a $437.25');
  });

  it('EV-83: con VUELOS apagada la corrida no avanza y el clasificador no ofrece el camino', async () => {
    vi.stubEnv('VUELOS', '0');
    const { caso } = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' });
    expect(caso.estado).toBe('error');
    expect(caso.error?.codigo).toBe('CAMINO_NO_DISPONIBLE');
    const clasificar = crearClasificadorFalso({ vuelos: false });
    const r = await clasificar({ imagen: { mime: 'image/png', bytes: new Uint8Array([1]) }, nombreArchivo: 'pase-abordar-aero-demo.png' });
    expect(r.tipo).toBe('otro');
  });
});

describe('Textos prudentes (EV-82) y límites del contrato', () => {
  const escenarios = [
    { tipo: 'cancelacion', minutosRetraso: null, causa: 'tecnica', eleccion: 'reembolso' },
    { tipo: 'cancelacion', minutosRetraso: null, causa: 'no_informada', eleccion: 'fecha_posterior' },
    { tipo: 'retraso', minutosRetraso: 180, causa: 'tecnica', eleccion: 'no_eligio' },
    { tipo: 'retraso', minutosRetraso: 180, causa: 'no_informada', eleccion: 'no_eligio' },
    { tipo: 'retraso', minutosRetraso: 300, causa: 'operacion', eleccion: 'reembolso' },
    { tipo: 'retraso', minutosRetraso: 300, causa: 'operacion', eleccion: 'vuelo_sustituto' },
    { tipo: 'retraso', minutosRetraso: 90, causa: 'tecnica', eleccion: 'no_eligio' },
    { tipo: 'retraso', minutosRetraso: 30, causa: 'tecnica', eleccion: 'no_eligio' },
    { tipo: 'retraso', minutosRetraso: 240, causa: 'no_informada', eleccion: 'no_eligio' },
    { tipo: 'cancelacion', minutosRetraso: null, causa: 'autoridad', eleccion: 'no_eligio' },
  ] as const;
  const pase = { aerolinea: 'Aero Demo', numero: 'AD 214', fecha: '2026-12-05', origen: 'Ciudad de México', destino: 'Guadalajara', precioBoleto: null };

  it.each(escenarios)('%o', s => {
    const vuelo = vueloCalculado(pase, { ...s, precioBoleto: 1749, parteNoRealizada: null }, 'persona');
    const vista = vistaCompensacion(vuelo.compensacion!, s);
    if (vista.cifra) {
      const visible = `${vista.cifra.etiqueta} ${vista.condicion}`.toLowerCase();
      expect(visible).toContain('podrías tener derecho');
      expect(visible).toContain('si la causa es de la aerolínea');
      expect(vista.fundamentos.length).toBeGreaterThan(0);
      vista.fundamentos.forEach(f => expect(f.fuenteUrl).toMatch(/^https:\/\//));
    }
    const ley = bloqueLeyVuelo(vuelo.compensacion!);
    if (ley) expect(ley.length).toBeLessThanOrEqual(900);
    const carta = moduloVuelo.cartaDePlantilla({ ...casoEjemplo(), tipo: 'vuelo', vuelo }, { hoy: HOY, version: 1, nombre: 'X' });
    expect(carta.parrafoPeticion.length).toBeLessThan(400);
    expect(validarCartaVuelo({ carta, vuelo, hechos: null })).toEqual([]);
  });
});

// Sondas de la revisión cruzada del PR #78, convertidas en pruebas.
describe('Revisión PR #78: privacidad, bordes, ruta y fecha', () => {
  const CANCELADO = { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' } as const;
  const paseCon = (descripcion: string, extra: Partial<Boleta> = {}): Boleta => ({ ...paseLeido, items: [{ descripcion, precio: null }], ...extra });

  it.each([
    ['ciudad con el nombre pegado al destino', `AD 214 Ciudad de México → Guadalajara Pasajera ${NOMBRE_PASE}`],
    ['nombre antes de la ruta', `Pasajera ${NOMBRE_PASE} AD 214 Ciudad de México → Guadalajara`],
    ['códigos y nombre', `AD 214 MEX-GDL ${NOMBRE_PASE} ${RESERVACION}`],
  ])('EV-80 (%s): nombre y reservación no llegan al caso, los eventos ni el correo', async (_, descripcion) => {
    const lector = paseCon(descripcion, { tienda: 'Aero Demo', observaciones: `Pasajera ${NOMBRE_PASE}`, folio: RESERVACION });
    const { caso, c, repo } = await corrida('Aero Demo canceló mi vuelo AD 214 del 5 de diciembre.', CANCELADO, { lector });
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.vuelo).toMatchObject({ origen: 'Ciudad de México', destino: 'Guadalajara' });
    const mensajero = crearMensajero({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [persona.correo], urlBase: 'https://ejemplo.test' });
    await mensajero.aprobarYEnviar(caso.id, caso.carta!.version, c.servicios);
    const guardado = JSON.stringify(await repo.leer(caso.id));
    const eventos = JSON.stringify(await repo.leerEventos(caso.id, 0));
    const correos = JSON.stringify(c.correo.enviados);
    for (const dato of ['MARIANA', 'Mariana', 'TORRES', 'RUIZ', RESERVACION]) {
      expect(guardado, `caso: ${dato}`).not.toContain(dato);
      expect(eventos, `eventos: ${dato}`).not.toContain(dato);
      expect(correos, `correo: ${dato}`).not.toContain(dato);
    }
  });

  it('una clasificación con texto libre se guarda con el resumen rehecho del vuelo', async () => {
    const { caso } = await corrida(RELATO_CANCELADO, CANCELADO, { lector: paseLeido });
    expect(caso.clasificacion!.resumen).toBe('Pase de abordar de Aero Demo, vuelo AD 214');
  });

  it.each([60, 61, 119, 120, 121, 239, 240, 241])('borde R12 desde la interfaz: con %i minutos la opción elegida da la cifra exacta', (m) => {
    const opcion = opcionDeMinutos(m);
    const base = { tipo: 'retraso', causa: 'tecnica', eleccion: m > 240 ? 'reembolso' : 'no_eligio', precioBoleto: 1749, parteNoRealizada: null } as const;
    const exacta = calcularCompensacionVuelo({ ...base, minutosRetraso: m }, { paisOrigen: 'MX', paisDestino: 'MX' });
    const elegida = calcularCompensacionVuelo({ ...base, minutosRetraso: opcion.minutos }, { paisOrigen: 'MX', paisDestino: 'MX' });
    expect(elegida.compensacion?.tramo).toBe(exacta.compensacion?.tramo);
    expect(elegida.compensacion?.formula).toBe(exacta.compensacion?.formula);
    expect(elegida.compensacion?.conceptos.map(c => c.monto)).toEqual(exacta.compensacion?.conceptos.map(c => c.monto));
  });

  it('las opciones de duración no se traslapan y 4 horas exactas es una opción propia', () => {
    expect(OPCIONES_DURACION.map(o => o.titulo)).toContain('4 horas exactas');
    expect(opcionDeMinutos(240).minutos).toBe(240);
    expect(opcionDeMinutos(120).id).toBe('1_a_2h');
    expect(opcionDeMinutos(60).id).toBe('hasta_1h');
  });

  it.each(['AD 214 MEX → CDG', 'AD 214 MEX → LHR', 'AD 214 Ciudad de México → París'])('ruta internacional (%s): sin cifra', async (descripcion) => {
    const { caso } = await corrida('Aero Demo canceló mi vuelo AD 214 del 5 de diciembre.', CANCELADO, { lector: paseCon(descripcion) });
    expect(caso.vuelo!.compensacion).toBeNull();
    expect(textoCarta(caso.carta!)).not.toContain('$437.25');
  });

  it('ruta no indicada o desconocida: no se da por mexicana ni se calcula', async () => {
    expect(rutaNacional('Origen no indicado', 'Destino no indicado')).toBe(false);
    expect(rutaDeTexto('AD 214 Ciudad de México → Atlantis')).toEqual({ origen: 'Ciudad de México', destino: 'Destino no indicado' });
    // Un pase sin ruta reconocida no es evidencia de vuelo (revisión del PR #92): sin carta ni cifra, aunque el relato la diga.
    const sinRuta = { ...PASE_SIN_FECHA, items: [{ descripcion: 'AD 214 Ciudad de México → Atlantis', precio: null }], observaciones: null };
    const { caso } = await corrida('Aero Demo canceló mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre.', CANCELADO, { lector: sinRuta });
    expect(caso.error!.codigo).toBe('BOLETA_ILEGIBLE');
    expect(caso.vuelo).toBeNull();
    expect(caso.carta).toBeNull();
  });

  it('sin fecha en el pase ni en el relato no se inventa la de hoy', async () => {
    const { caso } = await corrida('Aero Demo canceló mi vuelo AD 214 de Ciudad de México a Guadalajara.', CANCELADO);
    expect(caso.estado).toBe('error');
    expect(caso.error!.codigo).toBe('FALTA_FECHA');
    expect(caso.carta).toBeNull();
  });

  it('la fecha del pase manda sobre la del relato, y una fecha futura del documento no se usa', () => {
    const conPase = (fechaCompra: string, relato: string) => datosDelPase({ boleta: { ...paseLeido, fechaCompra }, relato, hoy: HOY })?.fecha;
    expect(conPase('2026-12-05', 'Mi vuelo del 3 de diciembre se canceló')).toBe('2026-12-05');
    expect(conPase('2026-12-20', 'Mi vuelo del 3 de diciembre se canceló')).toBe('2026-12-03');
    expect(conPase('2026-12-20', 'Mi vuelo se canceló')).toBeNull();
  });

  it('la carta no afirma que el vuelo salió ni toma hechos de un párrafo libre del Redactor', async () => {
    const { caso } = await corrida(RELATO_RETRASO, { precioBoleto: 1749, minutosRetraso: 300, tipoVuelo: 'retraso', causa: 'tecnica', eleccion: 'reembolso' }, {
      redactor: async () => ({ ...casoEjemplo().carta!, origen: 'redactor', parrafoFalla: 'El personal me prometió el reembolso y confirmó su responsabilidad por escrito.' }),
    });
    const texto = textoCarta(caso.carta!);
    expect(texto).not.toContain('salió');
    expect(texto).toContain('El vuelo tuvo una demora de más de cuatro horas');
    expect(texto).not.toContain('prometió');
    expect(caso.carta!.origen).toBe('plantilla');
  });

  it('el cierre pide respuesta en 10 días naturales, igual que el plazo de pago (plazoRespuesta)', async () => {
    const { caso } = await corrida(RELATO_CANCELADO, CANCELADO);
    expect(caso.carta!.plazoRespuesta).toEqual({ dias: 10, unidad: 'naturales' });
    expect(textoCarta(caso.carta!)).toContain('10 días naturales');
    expect(textoCarta(caso.carta!)).not.toContain('días hábiles');
    expect(caso.carta!.parrafoPeticion.length).toBeLessThanOrEqual(400);
  });

  it('R17: un precio fuera del rango de la interfaz se vuelve a preguntar en el servidor', () => {
    const caso = { respuestas: { precioBoleto: 1_000_001 }, vuelo: null, relatoEscrito: RELATO_CANCELADO };
    expect(preguntasVuelo(caso).map(p => p.campo)).toContain('precioBoleto');
    expect(preguntasVuelo({ ...caso, respuestas: { precioBoleto: 0.5 } }).map(p => p.campo)).toContain('precioBoleto');
    expect(preguntasVuelo({ ...caso, respuestas: { precioBoleto: 1_000_000 } }).map(p => p.campo)).not.toContain('precioBoleto');
    expect(leerMonto('1,000,001')).toBeNull();
  });

  it('fechaVuelo respondida (PR #83) manda sobre el pase y evita FALTA_FECHA', async () => {
    expect(datosDelPase({ boleta: { ...paseLeido, fechaCompra: '2026-12-05' }, relato: null, hoy: HOY, fechaRespondida: '2026-12-04' })?.fecha).toBe('2026-12-04');
    const { caso } = await corrida('Aero Demo canceló mi vuelo AD 214 de Ciudad de México a Guadalajara.', { ...CANCELADO, fechaVuelo: '2026-12-05' });
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.vuelo!.fecha).toBe('2026-12-05');
  });
});

// Recotejo del PR #78: la clasificación con texto libre del clasificador (3 casos del revisor y un error).
describe('EV-80 · la clasificación no conserva nombre ni reservación en ningún camino', () => {
  const NOMBRE = 'Mariana Ruiz';
  const sucia = (senales: string[] = []): Clasificacion => ({
    ...clasificacion, resumen: `Pase de abordar de Aero Demo, vuelo AD 214, ${NOMBRE} ${RESERVACION}`, senales,
  });
  const PROHIBIDOS = ['Mariana', 'MARIANA', 'Ruiz', 'RUIZ', RESERVACION];
  const DATOS = { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' } as const;

  async function revisar(r: Awaited<ReturnType<typeof corrida>>, enviar: boolean) {
    if (enviar) {
      const mensajero = crearMensajero({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [persona.correo], urlBase: 'https://ejemplo.test' });
      await mensajero.aprobarYEnviar(r.caso.id, r.caso.carta!.version, r.c.servicios);
    }
    const final = (await r.repo.leer(r.caso.id))!;
    const textos = {
      caso: JSON.stringify(final),
      eventos: JSON.stringify(await r.repo.leerEventos(r.caso.id, 0)),
      correo: JSON.stringify(r.c.correo.enviados),
      resumen: JSON.stringify(resumenDeCaso(final, 'https://ejemplo.test')),
    };
    for (const [donde, texto] of Object.entries(textos)) {
      for (const dato of PROHIBIDOS) expect(texto, `${donde}: ${dato}`).not.toContain(dato);
    }
    return final;
  }

  it('éxito con el resumen contaminado (caso 1 del revisor)', async () => {
    const r = await corrida(RELATO_CANCELADO, DATOS, { clasificacion: sucia() });
    expect(r.caso.estado).toBe('listo_para_aprobar');
    const final = await revisar(r, true);
    expect(final.estado).toBe('enviado');
    expect(final.clasificacion!.resumen).toBe('Pase de abordar de Aero Demo, vuelo AD 214');
  });

  it('éxito con resumen y señales contaminados (caso 2 del revisor)', async () => {
    const r = await corrida(RELATO_CANCELADO, DATOS, { clasificacion: sucia([`Pasajera ${NOMBRE}`, `Reserva ${RESERVACION}`, 'Moneda MXN']) });
    const final = await revisar(r, true);
    expect(final.clasificacion!.senales).toEqual(['Moneda MXN']);
  });

  it('FALTA_FECHA con el resumen contaminado (caso 3 del revisor)', async () => {
    const r = await corrida('Aero Demo canceló mi vuelo AD 214 de Ciudad de México a Guadalajara.', DATOS, { clasificacion: sucia([`Pasajera ${NOMBRE}`]) });
    expect(r.caso.estado).toBe('error');
    expect(r.caso.error!.codigo).toBe('FALTA_FECHA');
    const final = await revisar(r, false);
    // La aerolínea y el número salen de la lectura del pase (no del resumen); el nombre y la clave, no.
    expect(final.clasificacion!.resumen).toBe('Pase de abordar de Aero Demo, vuelo AD 214');
  });

  it('error antes de leer el pase (bandera apagada) con el resumen contaminado', async () => {
    const r = await corrida(RELATO_CANCELADO, DATOS, { clasificacion: sucia([`Reserva ${RESERVACION}`]), vuelos: '0' });
    expect(r.caso.estado).toBe('error');
    await revisar(r, false);
  });
});

// QA de la entrega: un ticket de tienda leído en un caso de vuelo (elección manual tras «No es eso»).
describe('vuelo sobre la lectura de un ticket de tienda', () => {
  const TICKET: Clasificacion = { ...clasificacion, tipo: 'boleta', resumen: 'Ticket de Coppel por $8,999.00', senales: ['Moneda MXN'] };

  it('no toma la tienda como aerolínea: se detiene pidiendo el pase, sin carta ni destinatario de tienda', async () => {
    const r = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' }, { clasificacion: TICKET, lector: casoEjemplo().boleta! });
    expect(r.caso.estado).toBe('error');
    expect(r.caso.error!.codigo).toBe('BOLETA_ILEGIBLE');
    expect(r.caso.carta).toBeNull();
    expect(r.caso.canal).toBeNull();
    const todo = JSON.stringify(await r.repo.leer(r.caso.id)) + JSON.stringify(r.eventos);
    expect(todo).not.toContain('Coppel');
  });

  it('con el pase leído por el Lector, la aerolínea sale del pase aunque la clasificación diga ticket', async () => {
    const r = await corrida(RELATO_CANCELADO, { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' }, { clasificacion: TICKET, lector: paseLeido });
    expect(r.caso.estado).toBe('listo_para_aprobar');
    expect(r.caso.carta!.destinatario).toBe('Aero Demo');
    expect(r.caso.hechos!.tienda).toBe('Aero Demo');
    expect(JSON.stringify(r.caso)).not.toContain('Coppel');
  });
});

// Revisión del PR #89: un código de producto con forma de número de vuelo no prueba que la foto sea un pase.
describe('ticket de tienda con código de producto (TV55, LG55, HP214…)', () => {
  const PRODUCTOS = ['TV 55 pulgadas', 'LG 55 pulgadas', 'HP 214 impresora', 'TV55 SMART', 'XB 360 consola', 'SM 1234 celular'];
  const RELATO = 'Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre se retrasó más de cuatro horas.';
  const DATOS = { precioBoleto: 1749, minutosRetraso: 300, causa: 'tecnica', eleccion: 'reembolso' } as const;
  const ticket = (descripcion: string) => Boleta.parse({
    ...paseLeido, tienda: 'Tienda Centro', razonSocial: null, folio: null, observaciones: null,
    fechaCompra: '2026-11-21', total: 8999, items: [{ ...paseLeido.items[0], descripcion }],
  });
  const CLASIFICACIONES: [string, Clasificacion][] = [
    ['elección manual de vuelo (clasificado como ticket)', { ...clasificacion, tipo: 'boleta', resumen: 'Ticket de Tienda Centro por $8,999.00', senales: [] }],
    ['clasificación automática equivocada (pase_abordar)', { ...clasificacion, tipo: 'pase_abordar', resumen: 'Pase de abordar de Tienda Centro, vuelo TV 55', senales: [] }],
  ];

  it.each(PRODUCTOS)('datosDelPase con «%s»: sin datos del vuelo (ni aerolínea, ni precio, ni fecha del ticket)', producto => {
    expect(datosDelPase({ boleta: ticket(producto), relato: RELATO, hoy: HOY })).toBeNull();
  });

  for (const [nombre, c] of CLASIFICACIONES) {
    it.each(PRODUCTOS)(`${nombre} con «%s»: se detiene pidiendo el pase, sin carta, canal, cifra ni tienda`, async producto => {
      const r = await corrida(RELATO, DATOS, { clasificacion: c, lector: ticket(producto) });
      expect(r.caso.estado).toBe('error');
      expect(r.caso.error!.codigo).toBe('BOLETA_ILEGIBLE');
      expect(r.caso.carta).toBeNull();
      expect(r.caso.canal).toBeNull();
      expect(r.caso.vuelo).toBeNull();
      expect(JSON.stringify(await r.repo.leer(r.caso.id)) + JSON.stringify(r.eventos)).not.toMatch(/Tienda Centro|437\.25/);
    });
  }

  it('el pase real sigue funcionando: Aero Demo, AD 214, MEX → GDL', async () => {
    const r = await corrida(RELATO, DATOS, { clasificacion: CLASIFICACIONES[0]![1], lector: paseLeido });
    expect(r.caso.estado).toBe('listo_para_aprobar');
    expect(r.caso.carta!.destinatario).toBe('Aero Demo');
  });
});

// Pendiente del PR #78: el pase sin fecha ya no termina en FALTA_FECHA sin salida.
describe('fecha del vuelo cuando el pase no la trae', () => {
  const SIN_FECHA = 'Aero Demo canceló mi vuelo AD 214 de Ciudad de México a Guadalajara.';
  const DATOS = { precioBoleto: 1749, causa: 'tecnica', eleccion: 'reembolso' } as const;
  // La evidencia del vuelo sale de la lectura del pase (revisión del PR #92); el pase no trae la fecha.
  const PASE_LEIDO_SIN_FECHA: LecturaPase = { esPase: true, aerolinea: 'Aero Demo', numeroVuelo: 'AD 214', origen: 'MEX', destino: 'GDL', fecha: null };

  it('tras FALTA_FECHA se pregunta la fecha (primero) y nada más; con la respuesta, ya no', async () => {
    const { caso } = await corrida(SIN_FECHA, DATOS, { lectorPase: PASE_LEIDO_SIN_FECHA });
    expect(caso.error!.codigo).toBe('FALTA_FECHA');
    expect(preguntasVuelo(caso).map(p => p.campo)).toEqual(['fechaVuelo']);
    expect(datosFaltantes(caso, obtenerModuloTipo('vuelo')).map(d => d.campo)).toEqual(['fechaVuelo']);
    // Si la corrida terminó en FALTA_FECHA aunque ya hubiera una respuesta (la descartó), se vuelve a preguntar.
    expect(preguntasVuelo({ ...caso, respuestas: { ...caso.respuestas, fechaVuelo: '2026-12-05' } }).map(p => p.campo)).toEqual(['fechaVuelo']);
    expect(preguntasVuelo({ ...caso, estado: 'recibido', error: null, respuestas: { ...caso.respuestas, fechaVuelo: '2026-12-05' } })).toEqual([]);
    // La respuesta dada en pantalla sí la cierra: se envía.
    expect(preguntasPendientes({ ...caso, respuestas: { ...caso.respuestas, fechaVuelo: '2026-12-05' } }, { fechaVuelo: '2026-12-04' })).toEqual([]);
    // Antes de la corrida, o con otro error, la fecha no se pregunta: el pase puede traerla.
    expect(preguntasVuelo({ ...caso, estado: 'recibido', error: null }).map(p => p.campo)).not.toContain('fechaVuelo');
  });

  it('con la fecha respondida en /datos la corrida termina con carta y esa fecha (sin inventarla)', async () => {
    const { caso, c, repo } = await corrida(SIN_FECHA, DATOS, { lectorPase: PASE_LEIDO_SIN_FECHA });
    await repo.guardarDatos(caso.id, { versionEsperada: caso.versionDatos, respuestas: { fechaVuelo: '2026-12-05' } });
    const conFecha = (await repo.leer(caso.id))!;
    expect(conFecha.estado).toBe('recibido');
    exigirDatosCompletos(conFecha, obtenerModuloTipo('vuelo'));
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    const agentes: Agentes = { ...crearAgentesFalsos(conFecha), lectorPase: async () => PASE_LEIDO_SIN_FECHA };
    await crearOrquestador(agentes, { registrar: () => {} })(caso.id, inicio.runId, c.servicios);
    const final = (await repo.leer(caso.id))!;
    expect(final.estado).toBe('listo_para_aprobar');
    expect(final.vuelo!.fecha).toBe('2026-12-05');
    expect(final.carta!.bloqueCompra).toContain('5 de diciembre de 2026');
  });
});

// Seguimiento del revisor del PR #89: un pase bien leído de una aerolínea fuera de la lista no es una foto ilegible.
describe('pase de una aerolínea que no está en la lista de canales', () => {
  const RELATO = 'Mi vuelo AE 101 de Ciudad de México a Guadalajara del 5 de diciembre se retrasó más de cuatro horas.';
  const DATOS = { precioBoleto: 1749, minutosRetraso: 300, causa: 'tecnica', eleccion: 'reembolso' } as const;
  // Aerolínea ficticia de prueba: no existe y no está en la lista. La lectura del pase la trae bien leída
  // (es un pase, con número y ruta); el resumen del clasificador nunca basta (revisión del PR #92).
  const OTRO_PASE: LecturaPase = { esPase: true, aerolinea: 'Aerolínea Ejemplo', numeroVuelo: 'AE 101', origen: 'MEX', destino: 'GDL', fecha: '2026-12-05' };
  const comunSinEvidencia = Boleta.parse({ ...paseLeido, legible: false, tienda: null, razonSocial: null, items: [], folio: null, total: null, fechaCompra: null, observaciones: null });
  const CLASIFICACIONES: [string, Clasificacion][] = [
    ['clasificado como pase', { ...clasificacion, resumen: 'Pase de abordar de Aerolínea Ejemplo, vuelo AE 101' }],
    ['elegido a mano sobre otra clasificación', { ...clasificacion, tipo: 'boleta', resumen: 'Documento', senales: [] }],
  ];

  it.each(CLASIFICACIONES)('%s: CAMINO_NO_DISPONIBLE, sin carta, canal, vuelo ni cifra', async (_n, c) => {
    const r = await corrida(RELATO, DATOS, { clasificacion: c, lector: comunSinEvidencia, lectorPase: OTRO_PASE });
    expect(r.caso.estado).toBe('error');
    expect(r.caso.error!.codigo).toBe('CAMINO_NO_DISPONIBLE');
    expect(r.caso.carta).toBeNull();
    expect(r.caso.canal).toBeNull();
    expect(r.caso.vuelo).toBeNull();
    expect(JSON.stringify(await r.repo.leer(r.caso.id)) + JSON.stringify(r.eventos)).not.toMatch(/437\.25|Estimado|Atentamente/);
  });

  it.each([
    ['dice que no es un pase', { ...OTRO_PASE, esPase: false }],
    ['no trae la ruta', { ...OTRO_PASE, origen: null, destino: null }],
    ['no trae el número de vuelo', { ...OTRO_PASE, numeroVuelo: null }],
    ['no trae la aerolínea', { ...OTRO_PASE, aerolinea: null }],
  ] as [string, LecturaPase][])('con el resumen «Pase de abordar de Aerolínea Ejemplo», si la lectura del pase %s: BOLETA_ILEGIBLE', async (_n, lectorPase) => {
    const r = await corrida(RELATO, DATOS, { clasificacion: CLASIFICACIONES[0]![1], lector: comunSinEvidencia, lectorPase });
    expect(r.caso.error!.codigo).toBe('BOLETA_ILEGIBLE');
    expect(r.caso.carta).toBeNull();
    expect(r.caso.vuelo).toBeNull();
  });

  it('un ticket de tienda sigue siendo BOLETA_ILEGIBLE (pide el pase), no «aerolínea no disponible»', async () => {
    const ticket = Boleta.parse({ ...paseLeido, tienda: 'Tienda Centro', items: [{ ...paseLeido.items[0], descripcion: 'TV 55 pulgadas' }] });
    const r = await corrida(RELATO, DATOS, { clasificacion: CLASIFICACIONES[1]![1], lector: ticket });
    expect(r.caso.error!.codigo).toBe('BOLETA_ILEGIBLE');
  });
});

// Producción con IA real (VUELOS): clasificación «boleta» 0.95 y Lector común con legible: false → BOLETA_ILEGIBLE.
describe('producción: el vuelo con la lectura propia del pase', () => {
  const RELATO = 'Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre de 2026 se retrasó más de 4 horas.';
  const DATOS = { precioBoleto: 1749, minutosRetraso: 300, causa: 'tecnica', eleccion: 'reembolso' } as const;
  const COMO_BOLETA: Clasificacion = { ...clasificacion, tipo: 'boleta', confianza: 0.95, resumen: 'Pase de abordar', senales: [] };
  // Lo que responde el Lector común real ante un pase: no es un comprobante de compra.
  const comunReal = Boleta.parse({ ...paseLeido, legible: false, tienda: null, items: [], folio: null, total: null, fechaCompra: null,
    observaciones: 'La imagen es un pase de abordar, no un comprobante de compra.' });

  it('reproduce la falla: solo con el Lector común, el pase termina en BOLETA_ILEGIBLE', async () => {
    const r = await corrida(RELATO, DATOS, { clasificacion: COMO_BOLETA, lector: comunReal });
    expect(r.caso.error!.codigo).toBe('BOLETA_ILEGIBLE');
  });

  it.each([
    [{}], [{ aerolinea: 'AERO DEMO', numeroVuelo: 'AD214' }],
    [{ aerolinea: 'Aero Demo S.A. de C.V.', origen: 'Ciudad de México (MEX)', destino: 'Guadalajara (GDL)' }],
  ])('con la lectura del pase %o llega a la carta para Aero Demo, con la fecha del pase y $437.25', async cambios => {
    const lectorPase: LecturaPase = { esPase: true, aerolinea: 'Aero Demo', numeroVuelo: 'AD 214', origen: 'MEX', destino: 'GDL', fecha: '2026-12-05', ...cambios };
    const r = await corrida(RELATO, DATOS, { clasificacion: COMO_BOLETA, lector: comunReal, lectorPase });
    expect(r.caso.error).toBeNull();
    expect(r.caso.estado).toBe('listo_para_aprobar');
    expect(r.caso.carta!.destinatario).toBe('Aero Demo');
    expect(r.caso.vuelo!.fecha).toBe('2026-12-05');
    expect(JSON.stringify(r.caso.vuelo!.compensacion)).toContain('437.25');
  });

  it.each([
    ['un ticket (no es un pase)', { esPase: false, aerolinea: 'Tienda Centro', numeroVuelo: null, origen: null, destino: null, fecha: '2026-11-21' }],
    ['un ticket con código de producto', { esPase: true, aerolinea: 'Tienda Centro', numeroVuelo: 'TV 55', origen: null, destino: null, fecha: '2026-11-21' }],
  ] as [string, LecturaPase][])('%s sigue sin carta ni cifra', async (_n, lectorPase) => {
    const r = await corrida(RELATO, DATOS, { clasificacion: COMO_BOLETA, lector: comunReal, lectorPase });
    expect(r.caso.error!.codigo).toBe('BOLETA_ILEGIBLE');
    expect(r.caso.carta).toBeNull();
    expect(r.caso.vuelo).toBeNull();
  });
});

// Revisión Codex del PR #92: la evidencia del vuelo sale solo de la lectura del pase. Una clasificación
// pase_abordar decide el camino, pero su resumen nunca aporta aerolínea, número ni ruta.
describe('desacuerdo entre clasificador y lector del pase', () => {
  const RELATO = 'Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre de 2026 se retrasó más de 4 horas.';
  const DATOS = { precioBoleto: 1749, minutosRetraso: 300, causa: 'tecnica', eleccion: 'reembolso' } as const;
  const COMO_PASE: Clasificacion = { ...clasificacion, tipo: 'pase_abordar', confianza: 0.95, resumen: 'AERO DEMO AD214 MEX-GDL', senales: [] };
  const comunReal = Boleta.parse({ ...paseLeido, legible: false, tienda: null, razonSocial: null, items: [], folio: null, total: null,
    fechaCompra: null, observaciones: null });
  const TIENDA = { aerolinea: 'Tienda Centro', numeroVuelo: 'TV 55', origen: null, destino: null, fecha: '2026-11-21' };

  const sinCartaNiCifra = async (r: Awaited<ReturnType<typeof corrida>>) => {
    expect(r.caso.estado).toBe('error');
    expect(r.caso.error!.codigo).toBe('BOLETA_ILEGIBLE');
    expect(r.caso.carta).toBeNull();
    expect(r.caso.canal).toBeNull();
    expect(r.caso.vuelo).toBeNull();
    expect(JSON.stringify(await r.repo.leer(r.caso.id)) + JSON.stringify(r.eventos)).not.toMatch(/437\.25|Tienda Centro/);
  };

  it.each([
    ['dice que no es un pase', { esPase: false, ...TIENDA }],
    ['devuelve una tienda y un código de producto sin ruta', { esPase: true, ...TIENDA }],
    ['lee Aero Demo y el número, pero no la ruta', { esPase: true, aerolinea: 'Aero Demo', numeroVuelo: 'AD 214', origen: null, destino: null, fecha: '2026-12-05' }],
    ['lee la ruta, pero no la aerolínea', { esPase: true, aerolinea: null, numeroVuelo: 'AD 214', origen: 'MEX', destino: 'GDL', fecha: '2026-12-05' }],
  ] as [string, LecturaPase][])('resumen «AERO DEMO AD214 MEX-GDL» y el lector %s: sin carta ni cifra', async (_n, lectorPase) => {
    await sinCartaNiCifra(await corrida(RELATO, DATOS, { clasificacion: COMO_PASE, lector: comunReal, lectorPase }));
  });

  it('resumen «AERO DEMO AD214 MEX-GDL» y el Lector común sin evidencia (sin lectura propia): sin carta ni cifra', async () => {
    await sinCartaNiCifra(await corrida(RELATO, DATOS, { clasificacion: COMO_PASE, lector: comunReal }));
  });

  it('clasificador y lector de acuerdo: carta para Aero Demo con $437.25', async () => {
    const lectorPase: LecturaPase = { esPase: true, aerolinea: 'Aero Demo', numeroVuelo: 'AD 214', origen: 'MEX', destino: 'GDL', fecha: '2026-12-05' };
    const r = await corrida(RELATO, DATOS, { clasificacion: COMO_PASE, lector: comunReal, lectorPase });
    expect(r.caso.error).toBeNull();
    expect(r.caso.estado).toBe('listo_para_aprobar');
    expect(r.caso.carta!.destinatario).toBe('Aero Demo');
    expect(r.caso.vuelo!.numero).toBe('AD 214');
    expect(JSON.stringify(r.caso.vuelo!.compensacion)).toContain('437.25');
  });
});


// QA en producción (caso de IA real): «se retrasó más de 4 horas» se guardaba como 240 exactos, saltaba
// «¿Cuánto se retrasó tu vuelo?» y «¿Qué prefieres?», y terminaba en el borde sin cifra.
describe('duración del relato: una cota nunca cae en un borde', () => {
  const relato = (duracion: string) => `Mi vuelo AD 214 de Ciudad de México a Guadalajara del 5 de diciembre se retrasó ${duracion}.`;
  const BASE = { precioBoleto: 1749, causa: 'tecnica' } as const;
  const campos = (duracion: string, respuestas: RespuestasDatos = BASE) =>
    preguntasVuelo({ respuestas, vuelo: null, relatoEscrito: relato(duracion) }).map(p => p.campo);

  it.each([
    ['más de 4 horas', { cota: 'mas_de', tramo: 'mas_4h', minutos: 240 }],
    ['mas de cuatro horas', { cota: 'mas_de', tramo: 'mas_4h', minutos: 240 }],
    ['más de 4 horas y media', { cota: 'mas_de', tramo: 'mas_4h', minutos: 270 }],
    ['menos de 1 hora', { cota: 'menos_de', tramo: 'hasta_1h', minutos: 60 }],
    ['3 horas y media', { cota: 'exacta', tramo: '2_a_4h', minutos: 210 }],
    ['300 minutos', { cota: 'exacta', tramo: 'mas_4h', minutos: 300 }],
    ['3,999 horas', { cota: 'exacta', tramo: '2_a_4h', minutos: 239 }],
    ['4.001 horas', { cota: 'exacta', tramo: 'mas_4h', minutos: 241 }],
    // El intervalo toca o cruza un corte: el relato no decide el tramo.
    ['menos de 2 horas', { cota: 'menos_de', tramo: null, minutos: null }],
    ['casi 4 horas', { cota: 'menos_de', tramo: null, minutos: null }],
    ['más de 3 horas y 59 minutos', { cota: 'mas_de', tramo: null, minutos: null }],
    ['menos de 4 horas y 1 minuto', { cota: 'menos_de', tramo: null, minutos: null }],
    ['más de 3,999 horas', { cota: 'mas_de', tramo: null, minutos: null }],
    ['más de 3.999 horas', { cota: 'mas_de', tramo: null, minutos: null }],
    ['4 horas', { cota: 'exacta', tramo: null, minutos: null }],
    ['muchísimo', null],
  ] as const)('«%s» → %o', (duracion, esperado) => {
    expect(duracionDelRelato(relato(duracion))).toEqual(esperado);
  });

  // Revisión de #100: una cota que toca o cruza un corte fabricaba el borde o lo cruzaba.
  it.each([
    'más de 3 horas y 59 minutos', 'menos de 4 horas y 1 minuto', 'más de 3,999 horas', 'menos de 4 horas', 'más de 2 horas y media',
    'más de 59 minutos', 'menos de 1 hora y 1 minuto', 'más de 1,999 horas', 'menos de 2 horas y 1 minuto', 'más de 1 hora', 'más de 2 horas',
  ])('«%s» toca o cruza un corte: se pregunta cuánto se retrasó', duracion => {
    expect(campos(duracion)).toContain('minutosRetraso');
  });

  it.each(['más de 3 horas y 59 minutos', 'menos de 4 horas y 1 minuto', 'más de 3,999 horas'])(
    '«%s» con el orquestador real no corre: ni borde fabricado ni $437.25', async duracion => {
      await expect(corrida(relato(duracion), { ...BASE, eleccion: 'reembolso' })).rejects.toMatchObject({ codigo: 'FALTAN_DATOS' });
    });

  it('una cifra exacta de 300 minutos decide el tramo y pide la elección', async () => {
    expect(campos('300 minutos')).toEqual(['eleccion']);
    const { caso } = await corrida(relato('300 minutos'), { ...BASE, eleccion: 'reembolso' });
    expect(caso.vuelo!.situacion).toMatchObject({ minutosRetraso: 300, duracionRetraso: { origen: 'relato', cota: 'exacta' } });
    expect(caso.vuelo!.compensacion!.tramo).toBe('mas_de_4h');
    expect(JSON.stringify(caso.vuelo!.compensacion)).toContain('437.25');
  });

  it('la respuesta explícita de 240 minutos sigue en el borde, sin cifra (EV-123)', async () => {
    const { caso } = await corrida(relato('menos de 4 horas'), { ...BASE, minutosRetraso: 240 });
    expect(caso.vuelo!.compensacion!.tramo).toBe('exactamente_4h');
    expect(JSON.stringify(caso.vuelo!.compensacion)).not.toContain('437.25');
  });

  it('«más de 4 horas» no pregunta la duración, pero sí qué prefieres', () => {
    expect(campos('más de 4 horas')).toEqual(['eleccion']);
  });

  it.each(['4 horas', '2 horas', '1 hora', 'cuatro horas'])('«%s» a secas cae en un corte: se pregunta cuánto se retrasó', duracion => {
    expect(campos(duracion)).toContain('minutosRetraso');
  });

  it('«más de 4 horas» con «Mi dinero de vuelta» y $1,749 llega a $437.25 (tramo de más de 4 horas)', async () => {
    const { caso } = await corrida(relato('más de 4 horas'), { ...BASE, eleccion: 'reembolso' });
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.vuelo!.situacion).toMatchObject({ minutosRetraso: 240, duracionRetraso: { origen: 'relato', cota: 'mas_de' }, eleccion: 'reembolso' });
    expect(caso.vuelo!.compensacion!.tramo).toBe('mas_de_4h');
    expect(JSON.stringify(caso.vuelo!.compensacion)).toContain('437.25');
    expect(textoCarta(caso.carta!)).toContain('más de cuatro horas');
    expect(textoCarta(caso.carta!)).not.toContain('una demora de cuatro horas');
  });

  it('«más de 4 horas» sin elección no corre: la elección no se salta ni sale «no_eligio»', async () => {
    await expect(corrida(relato('más de 4 horas'), BASE)).rejects.toMatchObject({ codigo: 'FALTAN_DATOS' });
  });

  it('«más de 2 horas» no corre sin la duración: puede ser más de 4 horas', async () => {
    await expect(corrida(relato('más de 2 horas'), BASE)).rejects.toMatchObject({ codigo: 'FALTAN_DATOS' });
    const { caso } = await corrida(relato('más de 2 horas'), { ...BASE, minutosRetraso: 180 });
    expect(caso.vuelo!.compensacion!.tramo).toBe('de_2_a_4h');
  });

  it('la respuesta explícita manda sobre el relato, y su cota es exacta', async () => {
    const { caso } = await corrida(relato('más de 4 horas'), { ...BASE, minutosRetraso: 180 });
    expect(caso.vuelo!.situacion!.duracionRetraso).toEqual({ origen: 'respuesta', cota: 'exacta' });
    expect(caso.vuelo!.compensacion!.tramo).toBe('de_2_a_4h');
  });

  it('el cálculo respeta la cota guardada: 240 «más de» no es el borde; 240 exacto sí', () => {
    const situacion = { tipo: 'retraso', minutosRetraso: 240, causa: 'tecnica', eleccion: 'reembolso', precioBoleto: 1749, parteNoRealizada: null } as const;
    const ruta = { paisOrigen: 'MX', paisDestino: 'MX' } as const;
    expect(calcularCompensacionVuelo({ ...situacion, duracionRetraso: { origen: 'relato', cota: 'mas_de' } }, ruta).compensacion!.tramo).toBe('mas_de_4h');
    expect(calcularCompensacionVuelo({ ...situacion, duracionRetraso: { origen: 'respuesta', cota: 'exacta' } }, ruta).compensacion!.tramo).toBe('exactamente_4h');
    // «Menos de 240» cruza tres tramos: no hay cifra, se pide la duración.
    expect(calcularCompensacionVuelo({ ...situacion, duracionRetraso: { origen: 'relato', cota: 'menos_de' } }, ruta).error!.codigo).toBe('FALTA_DURACION_RETRASO');
    expect(calcularCompensacionVuelo({ ...situacion, minutosRetraso: 239, duracionRetraso: { origen: 'relato', cota: 'mas_de' } }, ruta).error!.codigo).toBe('FALTA_DURACION_RETRASO');
    // Casos guardados antes, sin la cota: se leen como cifra exacta.
    expect(calcularCompensacionVuelo(situacion, ruta).compensacion!.tramo).toBe('exactamente_4h');
  });
});
