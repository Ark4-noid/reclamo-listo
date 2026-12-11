// Módulo del tipo `plazos` (C7): EV-61 a EV-72 que tocan México y EV-120 a EV-122 (R10).
import { describe, expect, it } from 'vitest';
import {
  Caso, ErrorReclamo, type AgregadoPlazos, type Boleta, type CanalReclamo, type EventoNuevo, type Fecha, type Imagen,
} from '@/contracts';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';
import type { CambiosCorrida, ContextoTipo } from '@/services/tipos';
import { obtenerModuloTipo } from '@/services/tipos';
import {
  crearModuloPlazos, garantiaEscritaMeses, PARRAFO_REVOCACION, PARRAFO_REVOCACION_ESTIMADA, quiereArrepentirse, retractoDisponible,
  validarCartaRetracto,
} from '@/services/tipos/plazos';

const ID = 'caso_plazos_demo_0000000001';
const BOLETA: Boleta = {
  legible: true, tienda: 'Casa Norte', razonSocial: null, fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11',
  folio: 'CN-1042', moneda: 'MXN', total: 1899, items: [{ descripcion: 'Cafetera Aroma 12', precio: 1899 }],
  mencionaGarantia: false, paisDetectado: 'MX', confianza: 'alta', observaciones: null, canalCompra: 'a_distancia',
};
const CANAL: CanalReclamo = {
  tipo: 'correo', correo: 'devoluciones@casa-norte.test', urlFormulario: null, nombreCanal: 'Devoluciones de Casa Norte',
  fuenteUrl: 'https://casa-norte.test/devoluciones', fuenteTitulo: 'Devoluciones', verificado: true, origen: 'directorio',
  descartados: [], notas: null,
};

function casoPlazos(cambios: Partial<Caso> = {}, boleta: Partial<Boleta> | null = {}): Caso {
  const base = casoV2Ejemplo('plazos');
  return {
    ...base, id: ID, estado: 'procesando', runId: 'run_1', pais: 'MX', plazos: [], relato: null, hechos: null,
    derecho: null, normas: [], canal: null, carta: null, revision: null, escalamiento: null, respuestas: {},
    boleta: boleta === null ? null : { ...BOLETA, ...boleta }, ...cambios,
  };
}

type OpcionesPreparar = {
  boleta?: Boleta;
  detective?: () => Promise<CanalReclamo>;
  imagen?: Imagen | null;
  previo?: AgregadoPlazos | null;
};

/** Doble del contexto estrecho del integrador: sin repositorios, con agentes ya ligados de un argumento. */
function preparar(hoy: Fecha, opciones: OpcionesPreparar = {}) {
  const eventos: EventoNuevo[] = [];
  const parciales: CambiosCorrida[] = [];
  let lecturas = 0;
  const agentes = {
    lector: async () => { lecturas += 1; return opciones.boleta ?? BOLETA; },
    detective: opciones.detective ?? (async () => CANAL),
  };
  const contexto = {
    hoy, signal: new AbortController().signal,
    emitir: async (e: EventoNuevo) => { eventos.push(e); },
    agentes,
    insumos: {
      imagen: opciones.imagen ?? null, audio: null, plazosGuardados: opciones.previo ?? null,
      transcripcionRecuperada: () => null,
    },
    descartarAudio: async () => undefined,
    seguir: () => undefined,
    restante: () => 90_000,
    guardarParcial: (c: CambiosCorrida) => { parciales.push(c); },
    llamar: (_etapa: string, _t: unknown, fn: (equipo: typeof agentes) => Promise<unknown>) => fn(agentes),
  } as unknown as ContextoTipo;
  return { contexto, eventos, parciales, lecturas: () => lecturas };
}

const modulo = crearModuloPlazos({ activo: () => true, paisesConFechas: () => ['MX'], segundosDemo: () => undefined });

describe('registro', () => {
  it('el tipo plazos queda registrado con su módulo (una línea en el registro)', () => {
    const registrado = obtenerModuloTipo('plazos');
    expect(registrado.tipo).toBe('plazos');
    expect(registrado.validarCarta).toBe(validarCartaRetracto);
  });
});

describe('procesar: solo guardar los plazos', () => {
  it('EV-62 y EV-66: ticket a distancia entregado el viernes 11-12 → revocación al viernes 18-12 y reclamación al 11-02', async () => {
    const { contexto, eventos } = preparar('2026-12-11');
    const r = await modulo.procesar(casoPlazos(), contexto);
    expect(r.estado).toBe('plazos_guardados');
    const plazos = r.cambios.plazos ?? [];
    const retracto = plazos.find(p => p.id === 'retracto');
    expect(retracto).toMatchObject({ vence: '2026-12-18', certeza: 'confirmada', base: 'entrega', estado: 'vigente', diasRestantes: 7 });
    expect(retracto?.supuestos).toContain('Estimación: no contamos feriados.');
    expect(plazos.find(p => p.id === 'reclamo_directo')).toMatchObject({ vence: '2027-02-11', certeza: 'confirmada' });
    // Sin carta, sin canal y sin persona.
    expect(r.cambios.carta).toBeUndefined();
    expect(r.cambios).not.toHaveProperty('persona');
    expect(eventos.some(e => e.tipo === 'agente.paso' && e.herramienta === 'calcular_plazo')).toBe(true);
    // R8: el agregado durable vuelve al integrador (el módulo no escribe): sin foto, relato ni carta.
    const agregado = r.plazos?.agregado;
    expect(r.plazos?.proximoAviso).toBeNull(); // sin correo todavía, no hay aviso que programar
    expect(agregado).toMatchObject({ tienda: 'Casa Norte', producto: 'Cafetera Aroma 12', correo: null });
    expect(agregado?.venceEn).toBe('2027-02-18T23:59:59.999Z');
    expect(agregado).not.toHaveProperty('carta');
  });

  it('cada plazo trae su artículo y su fuente (EV-70)', async () => {
    const { contexto } = preparar('2026-12-11');
    const r = await modulo.procesar(casoPlazos(), contexto);
    for (const p of r.cambios.plazos ?? []) {
      expect(p.cita).toMatch(/artículo \d+ de la Ley Federal de Protección al Consumidor/);
      expect(p.fuenteUrl).toMatch(/^https:\/\//);
    }
  });

  it('EV-63: compra en caja → la revocación no aplica y no hay garantía ofrecida sin mencionarla', async () => {
    const { contexto } = preparar('2026-12-11');
    const r = await modulo.procesar(casoPlazos({}, { canalCompra: 'tienda' }), contexto);
    const plazos = r.cambios.plazos ?? [];
    expect(plazos.find(p => p.id === 'retracto')?.estado).toBe('no_aplica');
    expect(plazos.some(p => p.id === 'garantia_ofrecida')).toBe(false);
    const conGarantia = await modulo.procesar(casoPlazos({}, { canalCompra: 'tienda', mencionaGarantia: true }), preparar('2026-12-11').contexto);
    expect(conGarantia.cambios.plazos?.find(p => p.id === 'garantia_ofrecida')).toMatchObject({ certeza: 'minimo_legal' });
  });

  it('EV-64 y EV-120: sin fecha de entrega, revocación estimada desde la compra y pregunta por la entrega', async () => {
    const { contexto } = preparar('2026-12-09');
    const r = await modulo.procesar(casoPlazos({}, { fechaEntrega: null }), contexto);
    const retracto = r.cambios.plazos?.find(p => p.id === 'retracto');
    expect(retracto).toMatchObject({ base: 'compra', certeza: 'estimada', pregunta: '¿Qué día lo recibiste?' });
    expect(retracto?.textoFecha).toContain('(estimación)');
    expect(retracto?.supuestos.join(' ')).toContain('Contamos desde la fecha de tu compra');
  });

  it('EV-121: «Garantía 12 meses» escrita en el ticket → 12 meses, no 90 días', async () => {
    expect(garantiaEscritaMeses({ ...BOLETA, observaciones: 'Garantía 12 meses con el fabricante' })).toBe(12);
    expect(garantiaEscritaMeses({ ...BOLETA, items: [{ descripcion: 'Garantía de 1 año', precio: null }] })).toBe(12);
    const { contexto } = preparar('2026-12-11');
    const r = await modulo.procesar(casoPlazos({}, { observaciones: 'Garantía 12 meses', mencionaGarantia: true }), contexto);
    expect(r.cambios.plazos?.find(p => p.id === 'garantia_ofrecida')).toMatchObject({ vence: '2027-12-11', certeza: 'confirmada' });
  });

  it('la fecha de entrega que confirma la persona manda sobre el ticket', async () => {
    const { contexto } = preparar('2026-12-14');
    const r = await modulo.procesar(casoPlazos({ respuestas: { fechaEntrega: '2026-12-14' } }, { fechaEntrega: null }), contexto);
    expect(r.cambios.plazos?.find(p => p.id === 'retracto')).toMatchObject({ vence: '2026-12-21', certeza: 'confirmada' });
  });

  it('sin ticket leído, llama al Lector una vez y guarda el avance', async () => {
    const p = preparar('2026-12-11', { imagen: { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) } });
    const r = await modulo.procesar(casoPlazos({}, null), p.contexto);
    expect(p.lecturas()).toBe(1);
    expect(p.parciales[0]?.boleta?.tienda).toBe('Casa Norte');
    expect(r.estado).toBe('plazos_guardados');
  });

  it('sin ticket leído y sin imagen en los insumos: datos inválidos, sin llamar al Lector', async () => {
    const p = preparar('2026-12-11');
    await expect(modulo.procesar(casoPlazos({}, null), p.contexto)).rejects.toMatchObject({ codigo: 'DATOS_INVALIDOS' });
    expect(p.lecturas()).toBe(0);
  });

  it('el cálculo conserva el correo, los cambios y los avisos de los plazos ya guardados', async () => {
    const primero = await modulo.procesar(casoPlazos(), preparar('2026-12-11').contexto);
    const efecto = { estado: 'hecho' as const, clave: 'correo:x:1', idProveedor: null, en: '2026-12-11T18:00:00.000Z' };
    const previo: AgregadoPlazos = {
      ...(primero.plazos?.agregado as AgregadoPlazos), correo: 'mariana@example.com', cambiosCorreo: 2, avisos: { correo: efecto },
    };
    const r = await modulo.procesar(casoPlazos({ respuestas: { fechaEntrega: '2026-12-12' } }), preparar('2026-12-12', { previo }).contexto);
    expect(r.plazos?.agregado).toMatchObject({ correo: 'mariana@example.com', cambiosCorreo: 2, avisos: { correo: efecto } });
    expect(r.plazos?.proximoAviso).toBeInstanceOf(Date);
  });

  it('los cambios solo usan claves de la lista blanca del integrador', async () => {
    const permitidas = new Set(['pais', 'relato', 'boleta', 'hechos', 'derecho', 'normas', 'canal', 'carta', 'revision',
      'escalamiento', 'plazos', 'clasificacion', 'vuelo', 'cobro']);
    const guardar = await modulo.procesar(casoPlazos(), preparar('2026-12-11').contexto);
    const arrepentirse = await modulo.procesar(casoPlazos({ respuestas: { intencion: 'arrepentirse' } }), preparar('2026-12-14').contexto);
    for (const r of [guardar, arrepentirse]) for (const clave of Object.keys(r.cambios)) expect(permitidas.has(clave), clave).toBe(true);
  });
});

describe('procesar: «Arrepentirme»', () => {
  it('EV-67: con el plazo vigente arma la carta estándar que cita solo el artículo 56, con su fuente', async () => {
    const { contexto } = preparar('2026-12-14');
    const caso = casoPlazos({ respuestas: { relato: 'Me arrepiento de esta compra y quiero revocarla.' } });
    expect(quiereArrepentirse(caso)).toBe(true);
    const r = await modulo.procesar(caso, contexto);
    expect(r.estado).toBe('listo_para_aprobar');
    const carta = r.cambios.carta!;
    expect(carta.origen).toBe('plantilla');
    expect(carta.normasCitadas).toEqual(['mx-art56']);
    expect(carta.bloqueLey).toContain('artículo 56 de la Ley Federal de Protección al Consumidor');
    expect(carta.bloqueLey).toContain('https://');
    expect(carta.parrafoPeticion).toContain('envío de vuelta');
    expect(r.cambios.canal?.correo).toBe('devoluciones@casa-norte.test');
    // El caso resultante cumple los invariantes de `Caso` (listo_para_aprobar exige todo lo demás).
    const final = Caso.parse({ ...caso, ...r.cambios, estado: 'listo_para_aprobar' });
    expect(validarCartaRetracto(final, '2026-12-14')).toEqual([]);
    expect(final.escalamiento?.texto).toContain('queja');
  });

  it('sin canal encontrado la carta sale igual', async () => {
    const { contexto } = preparar('2026-12-14', { detective: async () => { throw new Error('sin red'); } });
    const r = await modulo.procesar(casoPlazos({ respuestas: { relato: 'Me arrepiento de esta compra y quiero revocarla.' } }), contexto);
    expect(r.estado).toBe('listo_para_aprobar');
    expect(r.cambios.canal?.tipo).toBe('no_encontrado');
  });

  it('EV-68 (con R10): sin revocación disponible no hay carta, y ningún texto dice «perdiste» ni «fuera de plazo»', async () => {
    // En México la revocación se cuenta en días hábiles sin feriados: siempre es una estimación (R10),
    // así que pasada su fecha «pudo terminar» y no se oculta. Lo que sí la quita es comprar en tienda.
    const { contexto } = preparar('2027-03-01');
    const r = await modulo.procesar(casoPlazos({ respuestas: { relato: 'Me arrepiento de esta compra y quiero revocarla.' } },
      { canalCompra: 'tienda' }), contexto);
    expect(r.estado).toBe('plazos_guardados');
    expect(r.cambios.carta).toBeUndefined();
    // La reclamación directa, confirmada y en días corridos, sí puede declararse pasada: con el texto prudente.
    const reclamo = r.cambios.plazos?.find(p => p.id === 'reclamo_directo');
    expect(reclamo).toMatchObject({ estado: 'vencido', accionDisponible: false,
      textoFecha: 'Este plazo ya pasó. Puede que tu garantía te cubra por más tiempo.' });
    expect(JSON.stringify(r.cambios)).not.toMatch(/perdiste|fuera de plazo/i);
  });

  it('EV-122: una estimación ya pasada no oculta «Arrepentirme»: pudo terminar y la carta se arma', async () => {
    const { contexto } = preparar('2026-12-17');
    const caso = casoPlazos({ respuestas: { relato: 'Me arrepiento de esta compra y quiero revocarla.' } }, { fechaEntrega: null });
    const r = await modulo.procesar(caso, contexto);
    const retracto = r.cambios.plazos?.find(p => p.id === 'retracto');
    expect(retracto).toMatchObject({ estado: 'pudo_terminar', accionDisponible: true });
    expect(retracto?.textoFecha).toMatch(/^Según nuestra estimación, este plazo pudo terminar el/);
    expect(retractoDisponible(retracto ?? null)).toBe(true);
    expect(r.estado).toBe('listo_para_aprobar');
    // R10: la carta no afirma que sigue dentro del plazo; lo plantea como cálculo y pide confirmarlo.
    expect(r.cambios.carta?.parrafoFalla).not.toMatch(/dentro del plazo/);
    expect(r.cambios.carta?.parrafoFalla).toMatch(/pudo terminar el .* Les pido confirmar si la revocación aún procede\./);
    const conCarta = { ...caso, ...r.cambios } as Caso;
    expect(validarCartaRetracto(conCarta, '2026-12-17')).toEqual([]);
    // Una carta que afirma la vigencia sobre una estimación pasada no pasa el validador.
    const afirmando = { ...conCarta, carta: { ...conCarta.carta!, parrafoFalla: PARRAFO_REVOCACION } };
    expect(validarCartaRetracto(afirmando, '2026-12-17').map(x => x.tipo)).toContain('dato_contradictorio');
  });

  it('vigente pero estimado: la carta lo plantea como cálculo propio', async () => {
    const { contexto } = preparar('2026-12-14');
    const r = await modulo.procesar(casoPlazos({ respuestas: { intencion: 'arrepentirse' } }), contexto);
    expect(r.cambios.carta?.parrafoFalla).toBe(PARRAFO_REVOCACION_ESTIMADA);
  });

  it('sin saber cómo se compró, pide el canal antes de correr', () => {
    const caso = casoPlazos({ respuestas: { relato: 'Me arrepiento de esta compra y quiero revocarla.' } }, { canalCompra: 'desconocido' });
    expect(modulo.datosFaltantes(caso)).toEqual([{ campo: 'canalCompra', pregunta: '¿Lo compraste por internet o por teléfono?' }]);
    expect(modulo.datosFaltantes(casoPlazos())).toEqual([]);
  });
});

describe('validarCarta (EV-70)', () => {
  it('rechaza una carta de retracto que cita una norma de otro país', async () => {
    const { contexto } = preparar('2026-12-14');
    const caso = casoPlazos({ respuestas: { relato: 'Me arrepiento de esta compra y quiero revocarla.' } });
    const r = await modulo.procesar(caso, contexto);
    const final = { ...caso, ...r.cambios, estado: 'listo_para_aprobar' as const };
    const mala = { ...final, carta: { ...final.carta!, normasCitadas: ['cl-art3bis' as const] } };
    expect(validarCartaRetracto(mala, '2026-12-14').map(p => p.tipo)).toContain('cita_no_respaldada');
    const sinFuente = { ...final, carta: { ...final.carta!, bloqueLey: 'Con fundamento en el artículo 56.' } };
    expect(validarCartaRetracto(sinFuente, '2026-12-14').map(p => p.tipo)).toContain('cita_no_respaldada');
    const otroMonto = { ...final, hechos: { ...final.hechos!, precio: 99 } };
    expect(validarCartaRetracto(otroMonto, '2026-12-14').map(p => p.tipo)).toContain('dato_contradictorio');
  });
});

describe('R11 y bandera', () => {
  it('Chile apagado: camino no disponible', async () => {
    const { contexto } = preparar('2026-12-11');
    await expect(modulo.procesar(casoPlazos({ pais: 'CL' }, { paisDetectado: 'CL', moneda: 'CLP' }), contexto))
      .rejects.toMatchObject({ codigo: 'CAMINO_NO_DISPONIBLE' });
  });

  it('EV-71: con PLAZOS apagada el módulo no calcula nada', async () => {
    const apagado = crearModuloPlazos({ activo: () => false });
    const p = preparar('2026-12-11');
    await expect(apagado.procesar(casoPlazos(), p.contexto)).rejects.toBeInstanceOf(ErrorReclamo);
    expect(p.eventos).toEqual([]);
  });
});

describe('documento, resumen y avisos de seguimiento', () => {
  it('el documento lista la compra y el resumen no lleva datos personales', async () => {
    const { contexto } = preparar('2026-12-14');
    const caso = casoPlazos({ respuestas: { relato: 'Me arrepiento de esta compra y quiero revocarla.' } });
    const r = await modulo.procesar(caso, contexto);
    const final = Caso.parse({ ...caso, ...r.cambios, estado: 'listo_para_aprobar' });
    const doc = modulo.documento(final, final.carta!);
    expect(doc.filas).toContainEqual(['Tienda', 'Casa Norte']);
    expect(doc.parrafos.join(' ')).toContain('artículo 56');
    const resumen = modulo.resumen({ ...final, estado: 'plazos_guardados', carta: null }, 'https://ejemplo.test/');
    expect(resumen.url).toBe(`https://ejemplo.test/caso/${ID}`);
    expect(JSON.stringify(resumen)).not.toMatch(/mariana|@/i);
    const plan = modulo.avisos(final, { ahora: new Date('2026-12-14T18:00:00Z'), enviadoEn: '2026-12-14T18:00:00Z', urlBase: 'https://ejemplo.test', segundosSeguimiento: 60 });
    expect(plan.programadoPara.toISOString()).toBe('2026-12-14T18:01:00.000Z');
    expect(plan.correo?.texto).toContain('buzón de prueba');
  });
});
