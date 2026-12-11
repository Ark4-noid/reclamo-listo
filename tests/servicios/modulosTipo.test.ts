import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { casoEjemplo, crearContenedorFalso } from '@/fakes';
import { crearAgentesFalsos } from '@/fakes/agentesFalsos';
import { crearOrquestador } from '@/orchestrator/orquestador';
import { validarCartaDeCaso } from '@/orchestrator/validadores';
import { crearMensajero } from '@/services/mensajero';
import { crearServicioPdf } from '@/services/pdf';
import { resumenDeCaso } from '@/services/resumen';
import { exigirDatosCompletos, obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';
import { huellaCorreo } from '@/services/indiceCorreo';
import { json } from '@/lib/http';
import { POST } from '@/app/api/casos/[id]/procesar/route';
import { reiniciarContenedor } from '@/lib/container';
import { moduloMinimo } from '../fixtures/moduloMinimo';

const T0 = Date.parse('2026-12-12T15:00:00.000Z');
const PEPPER = 'pepper-ficticio-'.repeat(3);
const originales = [obtenerModuloTipo('plazos'), obtenerModuloTipo('retracto')];
const despues = vi.hoisted(() => vi.fn());
vi.mock('next/server', () => ({ after: despues }));
afterEach(() => { originales.forEach(registrarModuloTipo); reiniciarContenedor(); vi.restoreAllMocks(); vi.unstubAllEnvs(); despues.mockClear(); });
const nuevo = { persona: casoEjemplo().persona, pais: 'MX' as const, relatoEscrito: 'Quiero devolver la compra.',
  boleta: { mime: 'image/png' as const, bytes: new Uint8Array([1]) }, audio: null };

describe('R16: extensión con un archivo y una línea de registro', () => {
  it('la ruta detiene datos incompletos antes de adquirir corrida o trabajo diferido', async () => {
    vi.stubEnv('MAINTENANCE', '0');
    vi.stubEnv('ENTRADA_UNICA', '1');
    registrarModuloTipo(moduloMinimo('plazos', () => {}));
    const c = crearContenedorFalso({ ahora: () => new Date(T0), correoSilencioso: true });
    (globalThis as { __reclamoListo?: unknown }).__reclamoListo = c;
    const caso = await c.servicios.casos.crear({ ...nuevo, tipo: 'plazos' });
    const iniciar = vi.spyOn(c.servicios.casos, 'iniciarCorrida');
    const respuesta = await POST(new Request('https://ejemplo.test/api/casos/id/procesar', { method: 'POST' }), { params: Promise.resolve({ id: caso.id }) });
    expect(respuesta.status).toBe(422);
    expect(await respuesta.json()).toMatchObject({ error: { codigo: 'FALTAN_DATOS' } });
    expect(iniciar).not.toHaveBeenCalled();
    expect(despues).not.toHaveBeenCalled();
    expect((await c.servicios.casos.leer(caso.id))!.corridas).toBe(0);
  });

  it('un módulo pendiente responde 409 antes de adquirir corrida aunque sus datos estén completos', async () => {
    vi.stubEnv('MAINTENANCE', '0'); vi.stubEnv('ENTRADA_UNICA', '1');
    const c = crearContenedorFalso({ ahora: () => new Date(T0), correoSilencioso: true });
    (globalThis as { __reclamoListo?: unknown }).__reclamoListo = c;
    // `plazos` (C7), `vuelo` (C8) y `cobro` (C9) ya tienen módulo: el tipo pendiente de ejemplo es `retracto`.
    const caso = await c.servicios.casos.crear({ ...nuevo, tipo: 'retracto' });
    const iniciar = vi.spyOn(c.servicios.casos, 'iniciarCorrida');
    const respuesta = await POST(new Request('https://ejemplo.test/api/casos/id/procesar', { method: 'POST' }), { params: Promise.resolve({ id: caso.id }) });
    expect(respuesta.status).toBe(409);
    expect(await respuesta.json()).toMatchObject({ error: { codigo: 'CAMINO_NO_DISPONIBLE' } });
    expect(iniciar).not.toHaveBeenCalled(); expect(despues).not.toHaveBeenCalled();
  });

  it.each(['real', 'falso'])('el módulo mínimo controla todo el recorrido con orquestador %s', async variante => {
    const ganchos: string[] = [];
    registrarModuloTipo(moduloMinimo('retracto', g => ganchos.push(g)));
    const c = crearContenedorFalso({ ahora: () => new Date(T0), correoPepper: PEPPER, correoSilencioso: true,
      permitidos: [nuevo.persona!.correo], pausaMs: () => 0 });
    const repo = c.servicios.casos;
    const caso = await repo.crear({ ...nuevo, tipo: 'retracto' });
    expect(() => exigirDatosCompletos(caso, obtenerModuloTipo(caso.tipo))).toThrow();
    expect((await repo.leer(caso.id))!.corridas).toBe(0);
    await repo.guardarDatos(caso.id, { versionEsperada: 0, respuestas: { fechaEntrega: '2026-12-10' } });
    const inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    await (variante === 'real' ? crearOrquestador(crearAgentesFalsos(caso), { registrar: () => {} }) : c.procesarCaso)(caso.id, inicio.runId, c.servicios);
    const listo = (await repo.leer(caso.id))!;
    expect(listo.estado).toBe('listo_para_aprobar');
    expect(validarCartaDeCaso(listo, '2026-12-12')).toEqual([]);
    expect(resumenDeCaso(listo, 'https://ejemplo.test').producto).toBe('Resumen del módulo mínimo');
    const bytes = await crearServicioPdf().generar(listo);
    expect((await PDFDocument.load(bytes)).getTitle()).toBe('Función de prueba');
    const aprobar = variante === 'real' ? crearMensajero({ buzonDemo: 'buzon-demo@reclamolisto.test',
      permitidos: [nuevo.persona!.correo], urlBase: 'https://ejemplo.test' }).aprobarYEnviar : c.aprobarYEnviar;
    const { caso: enviado } = await aprobar(caso.id, listo.carta!.version, c.servicios);
    expect(enviado.estado).toBe('enviado');
    expect(enviado.seguimiento!.programadoPara).toBe(new Date(T0 + 2 * 86400_000).toISOString());
    expect(c.correo.enviados.some(e => e.asunto === 'Aviso del módulo mínimo')).toBe(true);
    expect(c.correo.enviados.find(e => e.claveIdempotencia.startsWith('correo:'))!.texto).toContain('Contenido del módulo mínimo.');
    expect(new Set(ganchos)).toEqual(new Set(['procesar', 'validarCarta', 'cartaDePlantilla', 'documento', 'avisos', 'resumen', 'escalamiento']));
    const miembro = c.almacenIndiceCorreo!.miembros(`persona:${huellaCorreo(nuevo.persona!.correo, PEPPER)}`);
    expect(miembro).toEqual([{ miembro: `caso:${caso.id}`, puntaje: Date.parse(caso.creadoEn) + 14 * 86400_000 }]);
    expect(enviado.envio!.pdfBase64).toBeTruthy();
    expect((await json({ caso: enviado }).json()).caso.envio).not.toHaveProperty('pdfBase64');
    expect((await repo.leer(caso.id))!.envio!.pdfBase64).toBeTruthy();
  });

  it('plazos_guardados acepta intencion y vuelve a correr sin consumir un reintento', async () => {
    registrarModuloTipo(moduloMinimo('plazos', () => {}));
    registrarModuloTipo(moduloMinimo('retracto', () => {}));
    const c = crearContenedorFalso({ ahora: () => new Date(T0), correoSilencioso: true, pausaMs: () => 0 });
    const repo = c.servicios.casos;
    const caso = await repo.crear({ ...nuevo, tipo: 'plazos' });
    await repo.guardarDatos(caso.id, { versionEsperada: 0, respuestas: { fechaEntrega: '2026-12-10' } });
    let inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    await c.procesarCaso(caso.id, inicio.runId, c.servicios);
    expect((await repo.leer(caso.id))!.estado).toBe('plazos_guardados');
    await repo.guardarDatos(caso.id, { versionEsperada: 1, respuestas: { intencion: 'arrepentirse' } });
    inicio = await repo.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No reinició');
    await c.procesarCaso(caso.id, inicio.runId, c.servicios);
    expect(await repo.leer(caso.id)).toMatchObject({ estado: 'listo_para_aprobar', tipo: 'retracto', corridas: 1, respuestas: { intencion: 'arrepentirse' } });
  });

  it('un fallo del índice no revierte un envío durable ni revela el correo', async () => {
    const c = crearContenedorFalso({ ahora: () => new Date(T0), correoSilencioso: true, pausaMs: () => 0 });
    c.servicios.indiceCorreo = { registrar: async () => { throw new Error('Falla'); } };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const caso = await c.servicios.casos.crear(nuevo);
    const inicio = await c.servicios.casos.iniciarCorrida(caso.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    await c.procesarCaso(caso.id, inicio.runId, c.servicios);
    const { caso: enviado } = await c.aprobarYEnviar(caso.id, 1, c.servicios);
    expect(enviado.estado).toBe('enviado');
    expect(log.mock.calls.flat().join(' ')).not.toContain(nuevo.persona!.correo);
  });
});
