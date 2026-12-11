import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Agentes } from '@/agents/tipos';
import {
  CorridaObsoleta, ErrorAgente, textoCarta,
  type Boleta, type CanalReclamo, type Caso, type Contexto, type EventoCaso, type RevisionCarta, type Servicios,
} from '@/contracts';
import { BOLETA, CANAL, HECHOS, HOY_DEMO, PERSONA_EJEMPLO, RELATO, RELATO_EJEMPLO, derechoEjemplo } from '@/fakes/casoEjemplo';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearCorreoConsola, crearLimitesAbiertos, crearPdfSimple, crearTranscripcionFija } from '@/fakes/serviciosFalsos';
import { armarCarta } from '@/orchestrator/bloques';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { conSenal, crearPresupuesto } from '@/orchestrator/presupuesto';
import { NOTA_CITA_BUSQUEDA, canalDeRespaldo } from '@/orchestrator/respaldos';
import { validarCartaDeCaso } from '@/orchestrator/validadores';

const AHORA = new Date(`${HOY_DEMO}T18:00:00.000Z`); // mediodía en Ciudad de México

beforeEach(() => { vi.useFakeTimers({ now: AHORA }); });
afterEach(() => { vi.useRealTimers(); });

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const nunca = () => new Promise<never>(() => {});

type Demoras = Partial<Record<'escucha' | 'lector' | 'derechos' | 'detective' | 'redactor' | 'revisor', number>>;
type Llamadas = { redactor: { version: number; correccion: RevisionCarta | null }[]; revisor: number; contextos: Record<string, Contexto> };

const APROBADA: RevisionCarta = { aprobada: true, problemas: [], indicaciones: null };
const RECHAZADA: RevisionCarta = {
  aprobada: false,
  problemas: [{ tipo: 'tono', detalle: 'El párrafo de la falla suena a exigencia.', fragmento: null, origen: 'revisor' }],
  indicaciones: 'Suaviza el párrafo de la falla: describe el hecho sin exigir.',
};

/** Agentes simulados que devuelven el caso de ejemplo de México. No llaman a ningún modelo. */
function simulados(demoras: Demoras = {}, cambios: Partial<Agentes> = {}): { agentes: Agentes; llamadas: Llamadas } {
  const llamadas: Llamadas = { redactor: [], revisor: 0, contextos: {} };
  const tras = async <T>(agente: keyof Demoras, c: Contexto, valor: T): Promise<T> => {
    llamadas.contextos[agente] = c;
    if (demoras[agente]) await esperar(demoras[agente]);
    return valor;
  };
  const agentes: Agentes = {
    escucha: (_e, c) => tras('escucha', c, RELATO),
    lector: async (_e, c) => {
      await c.emitir({ tipo: 'agente.paso', agente: 'lector', texto: 'Buscando la tienda, la fecha y el monto', herramienta: 'ver_imagen', enlace: null });
      return tras('lector', c, BOLETA);
    },
    derechos: (_e, c) => tras('derechos', c, derechoEjemplo(c.hoy)),
    detective: (_e, c) => tras('detective', c, CANAL),
    redactor: (e, c) => {
      llamadas.redactor.push({ version: e.version, correccion: e.correccion });
      return tras('redactor', c, armarCarta({
        hechos: e.hechos, normas: e.normas, version: e.version, fecha: c.hoy, origen: 'redactor',
        asunto: 'Reclamo por pantalla que dejó de encender',
        parrafoFalla: 'El 7 de diciembre de 2026 la pantalla dejó de encender y desde entonces no ha sido posible usarla.',
        parrafoPeticion: 'Por lo anterior, solicito el cambio del producto por uno nuevo.',
      }));
    },
    revisor: (_e, c) => {
      llamadas.revisor += 1;
      return tras('revisor', c, APROBADA);
    },
    ...cambios,
  };
  return { agentes, llamadas };
}

function entorno() {
  const casos = crearRepositorioMemoria();
  const servicios: Servicios = {
    casos,
    transcripcion: crearTranscripcionFija(),
    correo: crearCorreoConsola({ buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [], silencioso: true }),
    pdf: crearPdfSimple(),
    limites: crearLimitesAbiertos(),
    ahora: () => new Date(),
  };
  return { casos, servicios };
}

async function nuevoCaso(servicios: Servicios, relatoEscrito: string | null = RELATO_EJEMPLO) {
  const caso = await servicios.casos.crear({
    persona: PERSONA_EJEMPLO,
    pais: 'MX',
    relatoEscrito,
    boleta: { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) },
    audio: relatoEscrito === null ? { mime: 'audio/webm', bytes: new Uint8Array([4, 5]) } : null,
  });
  const corrida = await servicios.casos.iniciarCorrida(caso.id);
  if (corrida.resultado !== 'iniciada') throw new Error('no se inició la corrida');
  return { id: caso.id, runId: corrida.runId };
}

/** Avanza el reloj simulado, de segundo en segundo, hasta que la promesa termine. */
async function hastaTerminar<T>(promesa: Promise<T>, maxSegundos = 400): Promise<T> {
  let lista = false;
  promesa.then(() => { lista = true; }, () => { lista = true; });
  for (let i = 0; i < maxSegundos && !lista; i += 1) await vi.advanceTimersByTimeAsync(1000);
  if (!lista) throw new Error('la corrida no terminó');
  return promesa;
}

async function correr(agentes: Agentes, opciones: { relatoEscrito?: string | null; servicios?: Servicios } = {}) {
  const { servicios } = opciones.servicios ? { servicios: opciones.servicios } : entorno();
  const { id, runId } = await nuevoCaso(servicios, opciones.relatoEscrito === undefined ? RELATO_EJEMPLO : opciones.relatoEscrito);
  const registro: string[] = [];
  const desde = Date.now();
  await hastaTerminar(crearOrquestador(agentes, { registrar: l => registro.push(l) })(id, runId, servicios));
  const caso = (await servicios.casos.leer(id)) as Caso;
  const eventos = await servicios.casos.leerEventos(id);
  return { id, runId, caso, eventos, ms: Date.now() - desde, registro, servicios };
}

function resumen(e: EventoCaso): string {
  switch (e.tipo) {
    case 'caso.estado': return `caso.estado ${e.estado}`;
    case 'agente.mensaje': return `agente.mensaje ${e.de}>${e.para}`;
    case 'caso.listo': return 'caso.listo';
    case 'caso.plazos_guardados': return 'caso.plazos_guardados';
    case 'entrada.clasificada': return 'entrada.clasificada';
    case 'caso.error': return `caso.error ${e.codigo}`;
    default: return `${e.tipo} ${e.agente}`;
  }
}
const tipos = (eventos: EventoCaso[]) => eventos.map(resumen);

describe('orquestador con agentes simulados', () => {
  it('caso de demo: orden de eventos, parejas en paralelo y resultado del guion', async () => {
    const { agentes, llamadas } = simulados({ escucha: 2000, lector: 3000, derechos: 4000, detective: 6000, redactor: 5000, revisor: 2000 });
    const { caso, eventos, ms, registro } = await correr(agentes);

    expect(tipos(eventos)).toEqual([
      'caso.estado procesando',
      'agente.inicio lector',
      'agente.inicio escucha',
      'agente.paso lector',
      'agente.resultado escucha',
      'agente.resultado lector',
      'agente.mensaje coordinador>derechos',
      'agente.mensaje coordinador>detective',
      'agente.inicio derechos',
      'agente.inicio detective',
      'agente.resultado derechos',
      'agente.resultado detective',
      'agente.mensaje derechos>redactor',
      'agente.inicio redactor',
      'agente.resultado redactor',
      'agente.inicio revisor',
      'agente.paso revisor',
      'agente.resultado revisor',
      'caso.estado listo_para_aprobar',
      'caso.listo',
    ]);
    expect(eventos.map(e => e.seq)).toEqual(eventos.map((_, i) => i + 1));
    // Lector ∥ Escucha (3 s) + Derechos ∥ Detective (6 s) + Redactor (5 s) + Revisor (2 s)
    expect(ms).toBe(16_000);

    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.error).toBeNull();
    expect(caso.hechos).toEqual(HECHOS);
    expect(caso.derecho).toMatchObject({
      escenario: 'dentro_de_plazo', normaPrincipal: 'mx-art82', normasApoyo: ['mx-art92', 'mx-art93'],
      fechaLimite: '2027-01-23', diasRestantes: 42, origen: 'agente',
    });
    expect(caso.normas.map(n => n.id)).toEqual(['mx-art82', 'mx-art92', 'mx-art93']);
    expect(caso.canal).toMatchObject({ tipo: 'correo', correo: 'atencion@coppel.com', origen: 'busqueda', verificado: true });
    expect(caso.carta).toMatchObject({ origen: 'redactor', version: 1, fecha: HOY_DEMO, destinatario: 'Atención a clientes Coppel' });
    expect(caso.revision).toEqual(APROBADA);
    expect(caso.escalamiento).toMatchObject({ organismo: 'PROFECO', via: 'concilianet' });
    expect(validarCartaDeCaso(caso, HOY_DEMO)).toEqual([]);

    // Aprobación a la primera: no se fuerza ninguna devolución.
    expect(llamadas.redactor).toEqual([{ version: 1, correccion: null }]);
    expect(llamadas.revisor).toBe(1);
    expect(tipos(eventos)).not.toContain('agente.mensaje revisor>redactor');

    const porAgente = (agente: string) => eventos.find(e => e.tipo === 'agente.resultado' && e.agente === agente);
    expect(porAgente('lector')).toMatchObject({ texto: 'Ticket leído', datos: [{ etiqueta: 'Tienda', valor: 'Coppel' }, { etiqueta: 'Fecha', valor: '21 nov 2026' }, { etiqueta: 'Total', valor: '$8,999.00 MXN' }] });
    expect(porAgente('derechos')).toMatchObject({ texto: 'Estás dentro del plazo', datos: [{ etiqueta: 'Norma', valor: 'arts. 82, 92 y 93 LFPC' }, { etiqueta: 'Límite', valor: '23 ene 2027' }, { etiqueta: 'Quedan', valor: '42 días' }] });
    expect(porAgente('detective')).toMatchObject({ texto: 'Confirmé el correo al leer la página oficial', datos: [{ etiqueta: 'Correo', valor: 'atencion@coppel.com' }, { etiqueta: 'Fuente', valor: 'centrodeayuda.coppel.com' }] });
    expect(porAgente('revisor')).toMatchObject({ texto: 'Carta aprobada' });
    expect(eventos.find(e => e.tipo === 'agente.mensaje' && e.para === 'redactor')).toMatchObject({ texto: 'Puede pedir cambio o devolución del dinero. Cita los artículos 82, 92 y 93.' });
    expect(eventos.find(e => e.tipo === 'agente.mensaje' && e.para === 'derechos')).toMatchObject({
      texto: 'Producto: Pantalla LED 55" 4K Smart Vista V55U. Precio: $8,999.00. Compra: 21 de noviembre en Coppel. Recepción: 23 de noviembre.',
    });
    // La duración de cada etapa queda registrada.
    expect(registro.some(l => /detective\s+6000 ms/.test(l))).toBe(true);
    expect(registro.some(l => /total\s+16000 ms\s+listo_para_aprobar/.test(l))).toBe(true);
  });

  it('devolución única: el Revisor devuelve una vez, el Redactor corrige y la versión 2 se aprueba', async () => {
    let revisiones = 0;
    const { agentes, llamadas } = simulados({}, { revisor: async () => { revisiones += 1; return revisiones === 1 ? RECHAZADA : APROBADA; } });
    const { caso, eventos } = await correr(agentes);

    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.carta).toMatchObject({ origen: 'redactor', version: 2 });
    expect(llamadas.redactor).toHaveLength(2);
    expect(llamadas.redactor[1]).toMatchObject({ version: 2, correccion: { aprobada: false, indicaciones: RECHAZADA.indicaciones } });
    expect(revisiones).toBe(2);
    const devolucion = eventos.find(e => e.tipo === 'agente.mensaje' && e.de === 'revisor');
    expect(devolucion).toMatchObject({ para: 'redactor', texto: RECHAZADA.indicaciones });
    expect(eventos.some(e => e.tipo === 'agente.paso' && e.agente === 'redactor' && e.texto === 'Corrigiendo la carta')).toBe(true);
    expect(eventos.filter(e => e.tipo === 'agente.resultado' && e.agente === 'redactor')).toHaveLength(2);
  });

  it('máximo una devolución: si la versión 2 tampoco pasa, se usa la carta estándar', async () => {
    const { agentes, llamadas } = simulados({}, { revisor: async () => RECHAZADA });
    const { caso, eventos } = await correr(agentes);

    expect(llamadas.redactor.map(l => l.version)).toEqual([1, 2]);
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.carta).toMatchObject({ origen: 'plantilla', version: 3 });
    expect(caso.revision).toEqual(APROBADA);
    expect(validarCartaDeCaso(caso, HOY_DEMO)).toEqual([]);
    expect(eventos.filter(e => e.tipo === 'agente.resultado' && e.agente === 'revisor').pop()).toMatchObject({
      texto: 'Carta aprobada', datos: expect.arrayContaining([{ etiqueta: 'Carta', valor: 'estándar' }]),
    });
  });

  it('los validadores de código devuelven la carta sin consultar al agente Revisor', async () => {
    const { agentes, llamadas } = simulados();
    const redactorBase = agentes.redactor;
    agentes.redactor = async (e, c) => {
      const carta = await redactorBase(e, c);
      return e.version === 1 ? { ...carta, parrafoFalla: 'La pantalla dejó de encender. Esto es una estafa.' } : carta;
    };
    const { caso, eventos } = await correr(agentes);

    expect(caso.carta).toMatchObject({ origen: 'redactor', version: 2 });
    expect(llamadas.revisor).toBe(1); // solo revisó la versión 2
    expect(eventos.find(e => e.tipo === 'agente.resultado' && e.texto === 'Carta devuelta para corregir')).toMatchObject({
      datos: [{ etiqueta: 'Acusación', valor: 'La carta no puede usar la expresión «estafa».' }],
    });
  });

  it('el código rearma los bloques: un Redactor que altera el monto o la ley no cambia la carta', async () => {
    const { agentes } = simulados();
    const redactorBase = agentes.redactor;
    agentes.redactor = async (e, c) => ({
      ...(await redactorBase(e, c)),
      bloqueCompra: 'Compré una pantalla por $1.00 MXN.',
      bloqueLey: 'El artículo 1 dispone que la tienda debe pagar una multa.',
      normasCitadas: ['mx-art7'],
      destinatario: 'Otra persona',
    });
    const { caso } = await correr(agentes);
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.carta).toMatchObject({ origen: 'redactor', normasCitadas: ['mx-art82', 'mx-art92', 'mx-art93'], destinatario: 'Atención a clientes Coppel' });
    expect(textoCarta(caso.carta!)).toContain('$8,999.00 MXN');
    expect(textoCarta(caso.carta!)).not.toMatch(/multa|\$1\.00/);
  });

  it('sin devolución cuando quedan menos de 30 s: pasa directo a la carta estándar', async () => {
    // 19 + 24 + 19 + 9 = 71 s → quedan 29 s
    const { agentes, llamadas } = simulados({ lector: 19_000, detective: 24_000, redactor: 19_000, revisor: 9_000 }, {});
    const revisorBase = agentes.revisor;
    agentes.revisor = async (e, c) => { await revisorBase(e, c); return RECHAZADA; };
    const { caso, eventos, ms } = await correr(agentes);

    expect(ms).toBe(71_000);
    expect(llamadas.redactor).toHaveLength(1);
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.carta).toMatchObject({ origen: 'plantilla', version: 2 });
    expect(eventos.some(e => e.tipo === 'agente.paso' && e.texto === 'Corrigiendo la carta')).toBe(false);
    expect(eventos.some(e => e.tipo === 'agente.paso' && e.texto === 'Usando la carta estándar')).toBe(true);
  });

  it('con 30 s o más sí hay devolución', async () => {
    // 19 + 24 + 19 + 8 = 70 s → quedan 30 s
    const { agentes, llamadas } = simulados({ lector: 19_000, detective: 24_000, revisor: 8_000 }, {});
    const redactorBase = agentes.redactor;
    // La primera versión tarda 19 s; la corrección, 5 s.
    agentes.redactor = async (e, c) => { await esperar(e.version === 1 ? 19_000 : 5_000); return redactorBase(e, c); };
    const revisorBase = agentes.revisor;
    let revisiones = 0;
    agentes.revisor = async (e, c) => { await revisorBase(e, c); revisiones += 1; return revisiones === 1 ? RECHAZADA : APROBADA; };
    const { caso, ms } = await correr(agentes);
    expect(llamadas.redactor).toHaveLength(2);
    expect(caso.carta).toMatchObject({ origen: 'redactor', version: 2 });
    expect(ms).toBe(83_000); // 70 + 5 de corrección + 8 de revisión
  });

  it('caída a plantilla: si el Redactor falla, la carta estándar pasa los validadores y la pantalla lo dice', async () => {
    const { agentes, llamadas } = simulados({}, { redactor: async () => { throw new Error('el modelo no respondió'); } });
    const { caso, eventos } = await correr(agentes);

    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.carta).toMatchObject({
      origen: 'plantilla', version: 1,
      parrafoFalla: 'La pantalla dejó de encender dos semanas después de recibirla.',
      parrafoPeticion: 'Por lo anterior, solicito el cambio del producto por uno nuevo.',
    });
    expect(llamadas.revisor).toBe(0); // la carta estándar la decide el código
    expect(eventos.find(e => e.tipo === 'agente.error')).toMatchObject({ agente: 'redactor', seRecupera: true });
    expect(eventos.find(e => e.tipo === 'agente.resultado' && e.agente === 'redactor')).toMatchObject({ texto: 'Carta estándar lista' });
    expect(tipos(eventos).slice(-2)).toEqual(['caso.estado listo_para_aprobar', 'caso.listo']);
  });

  it('BOLETA_ILEGIBLE: comprobante ilegible, sin tienda, o Lector caído', async () => {
    const ilegible: Boleta = { ...BOLETA, legible: false, tienda: null };
    const variantes: Partial<Agentes>[] = [
      { lector: async () => ilegible },
      { lector: async () => ({ ...BOLETA, tienda: null }) },
      { lector: async () => { throw new Error('sin respuesta'); } },
      { lector: async () => ({ basura: true }) as unknown as Boleta },
    ];
    for (const cambios of variantes) {
      const { caso, eventos } = await correr(simulados({}, cambios).agentes);
      expect(caso.estado).toBe('error');
      expect(caso.error).toEqual({ codigo: 'BOLETA_ILEGIBLE', mensaje: 'No pudimos leer el ticket. Sácale otra foto, con luz y de frente.', agente: 'lector' });
      expect(caso.carta).toBeNull();
      expect(tipos(eventos).pop()).toBe('caso.error BOLETA_ILEGIBLE');
      expect(tipos(eventos)).not.toContain('caso.listo');
      expect(eventos.find(e => e.tipo === 'agente.error')).toMatchObject({ agente: 'lector', seRecupera: false });
      expect(tipos(eventos)).not.toContain('agente.inicio derechos');
    }
  });

  it('FALTA_FECHA: ni el comprobante ni el relato traen la fecha de compra', async () => {
    const { agentes } = simulados({}, {
      lector: async () => ({ ...BOLETA, fechaCompra: null }),
      escucha: async () => ({ ...RELATO, fechaCompraDicha: null }),
    });
    const { caso } = await correr(agentes);
    expect(caso.error?.codigo).toBe('FALTA_FECHA');
    expect(caso.boleta).not.toBeNull(); // lo que se alcanzó a leer queda guardado
  });

  it('Escucha: una falla recuperable sigue con un relato mínimo; una falla de transcripción es fatal', async () => {
    const recuperable = await correr(simulados({}, { escucha: async () => { throw new Error('tope'); } }).agentes);
    expect(recuperable.caso.estado).toBe('listo_para_aprobar');
    expect(recuperable.caso.relato).toMatchObject({ problema: 'otro', problemaDetalle: 'El producto presenta una falla que impide su uso normal.', peticion: null });
    expect(recuperable.caso.carta?.parrafoPeticion).toBe('Por lo anterior, solicito el cambio del producto por uno nuevo.');
    expect(recuperable.eventos.find(e => e.tipo === 'agente.error')).toMatchObject({ agente: 'escucha', seRecupera: true });

    const fatal = await correr(simulados({}, {
      escucha: async () => { throw new ErrorAgente('TRANSCRIPCION_FALLO', { seRecupera: false, agente: 'escucha' }); },
    }).agentes, { relatoEscrito: null });
    expect(fatal.caso.error).toMatchObject({ codigo: 'TRANSCRIPCION_FALLO', agente: 'escucha' });
    expect(await fatal.servicios.casos.leerAudio(fatal.id)).toBeNull(); // el audio se descarta igual
  });

  it('Derechos: un análisis que cita una norma no admitida, o que falla, se reemplaza por las reglas fijas', async () => {
    const variantes: Partial<Agentes>[] = [
      { derechos: async (_e, c) => ({ ...derechoEjemplo(c.hoy), normasApoyo: ['mx-art92', 'mx-art77'] }) }, // art. 77 sin garantía
      { derechos: async (_e, c) => ({ ...derechoEjemplo(c.hoy), normasApoyo: ['cl-art20'] }) },
      { derechos: async (_e, c) => ({ ...derechoEjemplo(c.hoy), escenario: 'revisar_garantia', fechaLimite: null }) }, // contradice el plazo
      { derechos: async () => { throw new Error('tope'); } },
    ];
    for (const cambios of variantes) {
      const { caso, eventos } = await correr(simulados({}, cambios).agentes);
      expect(caso.estado).toBe('listo_para_aprobar');
      expect(caso.derecho).toMatchObject({ origen: 'reglas', escenario: 'dentro_de_plazo', normasApoyo: ['mx-art92', 'mx-art93'], fechaLimite: '2027-01-23' });
      expect(eventos.find(e => e.tipo === 'agente.error')).toMatchObject({ agente: 'derechos', seRecupera: true });
      expect(eventos.find(e => e.tipo === 'agente.resultado' && e.agente === 'derechos')).toMatchObject({
        datos: expect.arrayContaining([{ etiqueta: 'Análisis', valor: 'con reglas fijas' }]),
      });
    }
  });

  it('Derechos: la fecha límite y los días los fija el código, no el agente', async () => {
    const { agentes } = simulados({}, { derechos: async (_e, c) => ({ ...derechoEjemplo(c.hoy), fechaLimite: '2027-06-30', diasRestantes: 200 }) });
    const { caso } = await correr(agentes);
    expect(caso.derecho).toMatchObject({ origen: 'agente', fechaLimite: '2027-01-23', diasRestantes: 42 });
  });

  it('Detective: nunca es fatal; sin confirmación usa el directorio y lo dice', async () => {
    const caido = await correr(simulados({}, { detective: async () => { throw new Error('sin búsqueda'); } }).agentes);
    expect(caido.caso.estado).toBe('listo_para_aprobar');
    expect(caido.caso.canal).toMatchObject({ correo: 'atencion@coppel.com', origen: 'directorio', verificado: true, fuenteUrl: 'https://centrodeayuda.coppel.com/s/' });
    expect(caido.eventos.find(e => e.tipo === 'agente.resultado' && e.agente === 'detective')).toMatchObject({
      texto: 'Usé el canal de nuestro directorio',
      datos: [{ etiqueta: 'Correo', valor: 'atencion@coppel.com' }, { etiqueta: 'Fuente', valor: 'nuestro directorio, verificado el 10 de diciembre de 2026' }],
    });

    // El resultado cuenta la decisión completa cuando el sitio oficial no sirvió.
    const textoCon = async (canal: CanalReclamo) => {
      const { eventos } = await correr(simulados({}, { detective: async () => canal }).agentes);
      return eventos.find(e => e.tipo === 'agente.resultado' && e.agente === 'detective');
    };
    expect(await textoCon(canalDeRespaldo('Coppel', 'MX', [], 'no_abrio')))
      .toMatchObject({ texto: 'La página oficial no se dejó leer; usé el canal que verificamos el 10 de diciembre' });
    expect(await textoCon(canalDeRespaldo('Coppel', 'MX', [], 'sin_dato')))
      .toMatchObject({ texto: 'La página oficial no muestra el correo en su texto; usé el canal que verificamos el 10 de diciembre' });
    expect(await textoCon(canalDeRespaldo('Coppel', 'MX', [{ valor: 'quejas@coppel.com', motivo: 'No está escrito en el sitio.' }])))
      .toMatchObject({ texto: 'No pude confirmar el canal en el sitio oficial; usé el que verificamos el 10 de diciembre' });
    // Los otros dos finales: confirmado en un resultado de la búsqueda, o en un formulario oficial.
    expect(await textoCon({ ...CANAL, notas: NOTA_CITA_BUSQUEDA }))
      .toMatchObject({ texto: 'Confirmé el correo en un resultado de la búsqueda en el sitio oficial', datos: [{ valor: 'atencion@coppel.com' }, { etiqueta: 'Fuente', valor: 'centrodeayuda.coppel.com' }] });
    expect(await textoCon({ ...CANAL, tipo: 'formulario', correo: null, urlFormulario: 'https://www.coppel.com/contacto', notas: NOTA_CITA_BUSQUEDA }))
      .toMatchObject({ texto: 'Encontré el formulario en una página oficial' });
    // Lo que el modelo diga de la página fuente no basta para afirmar que no se dejó leer.
    expect(await textoCon({ ...CANAL, verificado: false, correo: 'atencion@coppel.com', descartados: [{ valor: 'https://centrodeayuda.coppel.com/s/', motivo: 'No cargó.' }] }))
      .toMatchObject({ texto: 'Usé el canal de nuestro directorio' });

    // Un correo «encontrado» fuera del dominio oficial, o sin verificar, se descarta.
    for (const canal of [{ ...CANAL, correo: 'quejas@otro-sitio.com', fuenteUrl: 'https://otro-sitio.com/coppel' }, { ...CANAL, correo: 'ventas@coppel.com', verificado: false }]) {
      const { caso } = await correr(simulados({}, { detective: async () => canal }).agentes);
      expect(caso.canal).toMatchObject({ correo: 'atencion@coppel.com', origen: 'directorio' });
      expect(caso.canal?.descartados[0]).toMatchObject({ valor: canal.correo });
    }
  });

  it('tienda fuera del directorio: sin canal, la carta se entrega para llevarla y el escalamiento va al teléfono', async () => {
    const { agentes } = simulados({}, { lector: async () => ({ ...BOLETA, tienda: 'Muebles La Esquina' }) });
    const { caso, eventos } = await correr(agentes);
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.canal).toMatchObject({ tipo: 'no_encontrado', origen: 'ninguno', verificado: false, correo: null });
    expect(caso.carta?.destinatario).toBe('Atención a clientes de Muebles La Esquina');
    expect(caso.escalamiento?.via).toBe('telefono_consumidor');
    expect(eventos.find(e => e.tipo === 'agente.resultado' && e.agente === 'detective')).toMatchObject({ texto: 'No encontré un canal oficial' });
  });

  it('CARTA_NO_VALIDA: si ni la carta estándar pasa los validadores, no hay carta ni envío', async () => {
    const conTarjeta: Boleta = { ...BOLETA, items: [{ descripcion: 'Pantalla 4111 1111 1111 1111', precio: 8999 }] };
    const { caso, eventos } = await correr(simulados({}, { lector: async () => conTarjeta }).agentes);
    expect(caso.estado).toBe('error');
    expect(caso.error).toMatchObject({ codigo: 'CARTA_NO_VALIDA', agente: 'revisor' });
    expect(caso.carta).toBeNull();
    expect(tipos(eventos).pop()).toBe('caso.error CARTA_NO_VALIDA');
    expect(tipos(eventos)).not.toContain('caso.listo');
  });

  it('RELATO_VACIO: sin audio y con un relato de menos de 15 caracteres', async () => {
    const { servicios, casos } = entorno();
    const { id, runId } = await nuevoCaso(servicios);
    await casos.guardarEnCorrida(id, runId, { relatoEscrito: 'no sirve' });
    await hastaTerminar(crearOrquestador(simulados().agentes, { registrar: () => {} })(id, runId, servicios));
    expect((await casos.leer(id))?.error).toMatchObject({ codigo: 'RELATO_VACIO', agente: 'escucha' });
  });
});

describe('presupuesto de la corrida', () => {
  it('un agente lento que ignora su señal no retiene la corrida: a su tope se usa el respaldo', async () => {
    const { agentes } = simulados({}, { redactor: nunca, derechos: nunca, detective: nunca });
    const { caso, ms, eventos } = await correr(agentes);
    // Derechos ∥ Detective vencen a los 15 s y 25 s; el Redactor, 20 s después.
    expect(ms).toBe(45_000);
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.derecho?.origen).toBe('reglas');
    expect(caso.canal?.origen).toBe('directorio');
    expect(caso.carta?.origen).toBe('plantilla');
    expect(eventos.filter(e => e.tipo === 'agente.error').map(e => e.tipo === 'agente.error' && e.agente)).toEqual(['derechos', 'detective', 'redactor']);
  });

  it('con todos los agentes al borde de su tope, la corrida no supera los 100 s', async () => {
    const { agentes } = simulados({ escucha: 19_900, lector: 19_900, derechos: 14_900, detective: 24_900, redactor: 19_900, revisor: 9_900 });
    const revisorBase = agentes.revisor;
    agentes.revisor = async (e, c) => { await revisorBase(e, c); return RECHAZADA; };
    const { caso, ms } = await correr(agentes);
    expect(ms).toBeLessThanOrEqual(100_000);
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(caso.carta?.origen).toBe('plantilla');
  });

  it('con todos los agentes colgados, termina a los 20 s con un error claro', async () => {
    const { agentes } = simulados({}, { lector: nunca, escucha: nunca, derechos: nunca, detective: nunca, redactor: nunca, revisor: nunca });
    const { caso, ms } = await correr(agentes);
    expect(ms).toBe(20_000);
    expect(caso.error?.codigo).toBe('BOLETA_ILEGIBLE');
  });

  it('TIEMPO_AGOTADO: el trabajo se aborta a los 98 s y el caso queda cerrado en error antes de los 100 s', async () => {
    const { servicios, casos } = entorno();
    const lento: Servicios = { ...servicios, casos: { ...casos, leerBoleta: async (id) => { await esperar(200_000); return casos.leerBoleta(id); } } };
    const { caso, ms, eventos } = await correr(simulados().agentes, { servicios: lento });
    expect(ms).toBe(98_000); // 100 s menos la reserva para el cierre
    expect(caso.estado).toBe('error');
    expect(caso.error).toMatchObject({ codigo: 'TIEMPO_AGOTADO', mensaje: 'Nos demoramos más de la cuenta. Inténtalo de nuevo.' });
    expect(tipos(eventos).pop()).toBe('caso.error TIEMPO_AGOTADO');
    // Lo que el flujo intente después no agrega eventos.
    await vi.advanceTimersByTimeAsync(150_000);
    expect(tipos(await casos.leerEventos(caso.id)).pop()).toBe('caso.error TIEMPO_AGOTADO');
  });

  it('una escritura tardía con runId viejo se rechaza y no toca la corrida nueva', async () => {
    const { servicios, casos } = entorno();
    const { id, runId: viejo } = await nuevoCaso(servicios);
    const tardias: unknown[] = [];
    const { agentes, llamadas } = simulados({}, {
      // El Lector ignora su señal y termina a los 60 s, cuando su corrida ya cerró.
      lector: async (_e, c) => {
        llamadas.contextos.lector = c;
        await esperar(60_000);
        await c.emitir({ tipo: 'agente.paso', agente: 'lector', texto: 'Paso tardío', herramienta: 'ver_imagen', enlace: null });
        await c.deps.casos.agregarEvento(id, viejo, { tipo: 'agente.inicio', agente: 'lector', texto: 'Evento tardío' }).catch(e => tardias.push(e));
        await c.deps.casos.guardarEnCorrida(id, viejo, { boleta: BOLETA }).catch(e => tardias.push(e));
        await c.deps.casos.cerrarCorrida(id, viejo, { estado: 'listo_para_aprobar', cambios: {} }).catch(e => tardias.push(e));
        return BOLETA;
      },
    });
    await hastaTerminar(crearOrquestador(agentes, { registrar: () => {} })(id, viejo, servicios));
    expect((await casos.leer(id))?.error?.codigo).toBe('BOLETA_ILEGIBLE');
    expect(llamadas.contextos.lector?.signal.aborted).toBe(true);

    // La persona reintenta: corrida nueva, con otro runId.
    const nueva = await casos.iniciarCorrida(id);
    expect(nueva).toMatchObject({ resultado: 'iniciada' });
    await vi.advanceTimersByTimeAsync(60_000); // el Lector de la corrida vieja termina ahora
    expect(tardias).toHaveLength(3);
    for (const e of tardias) expect(e).toBeInstanceOf(CorridaObsoleta);
    expect(await casos.leerEventos(id)).toEqual([]);
    expect(await casos.leer(id)).toMatchObject({ estado: 'procesando', boleta: null, carta: null });

    // Y el orquestador, llamado con el runId viejo, no hace nada.
    await hastaTerminar(crearOrquestador(simulados().agentes, { registrar: () => {} })(id, viejo, servicios));
    expect(await casos.leerEventos(id)).toEqual([]);
    expect((await casos.leer(id))?.estado).toBe('procesando');
  });

  it('una corrida vencida que recibe tarde su lectura no llama a los agentes ni borra el audio de la corrida siguiente', async () => {
    for (const lenta of ['leerBoleta', 'leerAudio'] as const) {
      const { servicios, casos } = entorno();
      const { id, runId: viejo } = await nuevoCaso(servicios, null); // con audio
      const casosLentos = { ...casos, [lenta]: async (i: string) => { await esperar(200_000); return casos[lenta](i); } };
      const { agentes, llamadas } = simulados();
      await hastaTerminar(crearOrquestador(agentes, { registrar: () => {} })(id, viejo, { ...servicios, casos: casosLentos }));
      expect((await casos.leer(id))?.error?.codigo, lenta).toBe('TIEMPO_AGOTADO');

      // La persona reintenta; la lectura de la corrida vieja responde después.
      expect(await casos.iniciarCorrida(id)).toMatchObject({ resultado: 'iniciada' });
      await vi.advanceTimersByTimeAsync(150_000);
      expect(llamadas.contextos, lenta).toEqual({}); // ni Lector ni Escucha fueron invocados
      expect(llamadas.redactor).toEqual([]);
      expect(await casos.leerAudio(id), lenta).not.toBeNull();
      expect(await casos.leerEventos(id)).toEqual([]);
      expect((await casos.leer(id))?.estado).toBe('procesando');
    }
  });

  it('no borra el audio si, al terminar de escuchar, la corrida vigente ya es otra', async () => {
    const { servicios, casos } = entorno();
    const { id, runId: viejo } = await nuevoCaso(servicios, null);
    const { agentes, llamadas } = simulados({ lector: 5_000, escucha: 5_000 });
    const corriendo = crearOrquestador(agentes, { registrar: () => {} })(id, viejo, servicios);
    await vi.advanceTimersByTimeAsync(2_000);

    // Mientras los agentes trabajan, la corrida vieja se cierra por fuera y empieza otra.
    await casos.cerrarCorrida(id, viejo, { estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: 'Algo falló.', agente: null } });
    const nueva = await casos.iniciarCorrida(id);
    expect(nueva).toMatchObject({ resultado: 'iniciada' });

    await hastaTerminar(corriendo);
    expect(await casos.leerAudio(id)).not.toBeNull(); // el audio es de la corrida nueva
    expect(llamadas.contextos.derechos).toBeUndefined(); // la vieja se detuvo ahí
    expect(await casos.leerEventos(id)).toEqual([]);
    expect(await casos.leer(id)).toMatchObject({ estado: 'procesando', boleta: null, error: null });
  });

  it('con la corrida vigente, el audio se borra después de escuchar, también si la corrida termina en error', async () => {
    const bien = await correr(simulados().agentes, { relatoEscrito: null });
    expect(bien.caso.estado).toBe('listo_para_aprobar');
    expect(await bien.servicios.casos.leerAudio(bien.id)).toBeNull();
    const mal = await correr(simulados({}, { lector: async () => { throw new Error('x'); } }).agentes, { relatoEscrito: null });
    expect(mal.caso.error?.codigo).toBe('BOLETA_ILEGIBLE');
    expect(await mal.servicios.casos.leerAudio(mal.id)).toBeNull();
  });

  it('un cierre lento cuenta en la duración total y el caso queda cerrado', async () => {
    const { servicios, casos } = entorno();
    const lento: Servicios = { ...servicios, casos: { ...casos, cerrarCorrida: async (...a) => { await esperar(2_000); return casos.cerrarCorrida(...a); } } };
    const { caso, ms, registro } = await correr(simulados({ redactor: 4_000 }).agentes, { servicios: lento });
    expect(ms).toBe(6_000);
    expect(caso.estado).toBe('listo_para_aprobar');
    expect(registro.at(-1)).toMatch(/total\s+6000 ms\s+listo_para_aprobar/);
  });

  it('un cierre colgado no retiene la corrida: espera 5 s como mucho y lo deja registrado', async () => {
    const { servicios, casos } = entorno();
    const colgado: Servicios = { ...servicios, casos: { ...casos, cerrarCorrida: () => nunca() } };
    const { caso, ms, registro } = await correr(simulados({ redactor: 4_000 }).agentes, { servicios: colgado });
    expect(ms).toBe(9_000);
    expect(caso.estado).toBe('procesando'); // no hay otra escritura posible; el candado de la corrida vence solo
    expect(registro.some(l => /no se pudo cerrar en listo_para_aprobar: El cierre no respondió en 5000 ms/.test(l))).toBe(true);
    expect(registro.at(-1)).toMatch(/total\s+9000 ms\s+sin cerrar \(listo_para_aprobar\)/);
  });

  it('ni con el trabajo y el cierre colgados se superan los 100 s', async () => {
    const { servicios, casos } = entorno();
    const todoColgado: Servicios = { ...servicios, casos: { ...casos, leerBoleta: () => nunca(), cerrarCorrida: () => nunca() } };
    const colgada = await correr(simulados().agentes, { servicios: todoColgado });
    expect(colgada.ms).toBe(100_000);
    expect(colgada.registro.at(-1)).toMatch(/total\s+100000 ms\s+sin cerrar \(TIEMPO_AGOTADO\)/);

    // Con un cierre lento, pero que responde dentro de la reserva, el error queda guardado a tiempo.
    const otro = entorno();
    const cierreLento: Servicios = { ...otro.servicios, casos: {
      ...otro.casos, leerBoleta: () => nunca(),
      cerrarCorrida: async (...a) => { await esperar(1_000); return otro.casos.cerrarCorrida(...a); },
    } };
    const lenta = await correr(simulados().agentes, { servicios: cierreLento });
    expect(lenta.ms).toBe(99_000);
    expect(lenta.caso.error?.codigo).toBe('TIEMPO_AGOTADO');
    expect(tipos(lenta.eventos).pop()).toBe('caso.error TIEMPO_AGOTADO');
  });

  it('un resultado que el repositorio rechaza se cierra en error, también con espera acotada', async () => {
    const { servicios, casos } = entorno();
    let intentos = 0;
    const exigente: Servicios = { ...servicios, casos: { ...casos, cerrarCorrida: async (id, runId, cierre) => {
      intentos += 1;
      if (cierre.estado !== 'error') throw new Error('El caso no cumple los invariantes');
      return casos.cerrarCorrida(id, runId, cierre);
    } } };
    const { caso, registro } = await correr(simulados().agentes, { servicios: exigente });
    expect(intentos).toBe(2);
    expect(caso).toMatchObject({ estado: 'error', error: { codigo: 'ERROR_INTERNO' }, carta: null });
    expect(registro.at(-1)).toMatch(/total\s+0 ms\s+ERROR_INTERNO/);
  });

  it('con reserva de cierre, el trabajo se aborta antes del tope y los agentes no pasan de ese límite', async () => {
    const p = crearPresupuesto({ totalMs: 100_000, reservaCierreMs: 2_000 });
    await vi.advanceTimersByTimeAsync(90_000);
    expect(p.restante()).toBe(10_000);
    const revisor = p.paraAgente(10_000, 0); // min(10, 10 − 0, 98 − 90) = 8 s
    const agotado = expect(p.agotado).rejects.toMatchObject({ codigo: 'TIEMPO_AGOTADO' });
    await vi.advanceTimersByTimeAsync(7_999);
    expect(revisor.aborted).toBe(false);
    expect(p.signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await agotado;
    expect(revisor.aborted).toBe(true);
    expect(p.signal.aborted).toBe(true);
    expect(p.restante()).toBe(2_000); // lo que queda es para el cierre
    expect(p.paraAgente(1_000, 0).aborted).toBe(true);
    p.cerrar();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(p.restante()).toBe(0);
  });

  it('paraAgente vence en min(tope, restante − reserva), encadenado al reloj global', async () => {
    const p = crearPresupuesto({ totalMs: 100_000 });
    expect(p.restante()).toBe(100_000);
    const lector = p.paraAgente(20_000, 60_000);
    await vi.advanceTimersByTimeAsync(19_999);
    expect(lector.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(lector.aborted).toBe(true);

    await vi.advanceTimersByTimeAsync(55_000); // van 75 s: quedan 25 s
    expect(p.restante()).toBe(25_000);
    const redactor = p.paraAgente(20_000, 10_000); // min(20, 25 − 10) = 15 s
    await vi.advanceTimersByTimeAsync(14_999);
    expect(redactor.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(redactor.aborted).toBe(true);
    expect(p.paraAgente(15_000, 10_000).aborted).toBe(true); // ya no cabe: 10 − 10 = 0

    const ultimo = p.paraAgente(20_000, 0);
    const agotado = expect(p.agotado).rejects.toMatchObject({ codigo: 'TIEMPO_AGOTADO' });
    await vi.advanceTimersByTimeAsync(10_000);
    await agotado;
    expect(p.signal.aborted).toBe(true);
    expect(ultimo.aborted).toBe(true);
    expect(p.restante()).toBe(0);
    p.cerrar();
  });

  it('conSenal rechaza al abortar aunque la promesa siga viva, y cerrar() detiene los relojes', async () => {
    const p = crearPresupuesto({ totalMs: 100_000 });
    const senal = p.paraAgente(5_000, 0);
    const colgada = expect(conSenal(nunca(), senal)).rejects.toThrow(/tope/);
    await vi.advanceTimersByTimeAsync(5_000);
    await colgada;
    await expect(conSenal(Promise.resolve(7), p.paraAgente(5_000, 0))).resolves.toBe(7);
    p.cerrar();
    expect(vi.getTimerCount()).toBe(0);
    expect(p.signal.aborted).toBe(true);
  });
});
