import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Contenedor, NuevoCaso, TipoCaso } from '@/contracts';
import { crearContenedorFalso } from '@/fakes';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioEntradas, VIDA_ENTRADA_MS } from '@/services/entradas/persistencia';
import { crearServicioEntradas } from '@/services/entradas/servicio';
import { obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';
import { moduloDefecto } from '@/services/tipos/defecto';
import { resumenDeCaso } from '@/services/resumen';

const original = obtenerModuloTipo('cobro');
afterEach(() => { registrarModuloTipo(original); vi.restoreAllMocks(); });
const RAW = 'Narración con SECRETO_NUMERO, SECRETO_TITULAR y SECRETO_SALDO.';
const LIMPIO = '[omitido]'; // Deliberately shorter than the input minimum.
const ahora = () => new Date('2026-12-12T15:00:00Z');
const nuevo = (tipo: TipoCaso = 'cobro'): NuevoCaso => ({ tipo, persona: null, pais: 'MX', relatoEscrito: RAW,
  boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
const registrar = (sanearTextoPersona: (texto: string) => string = () => LIMPIO) => registrarModuloTipo({ ...moduloDefecto,
  tipo: 'cobro', sanearTextoPersona, datosFaltantes: () => [] });

describe.each(['memoria', 'redis'] as const)('texto por tipo (%s)', variante => {
  it('recorta una salida saneada larga antes de guardar el caso y las respuestas', async () => {
    registrar(() => 'A'.repeat(4100));
    const repo = variante === 'memoria' ? crearRepositorioMemoria({ ahora }) : crearRepositorioRedis(crearAlmacenMemoria(ahora), { ahora });
    const c = await repo.crear(nuevo());
    expect(c.relatoEscrito).toHaveLength(4000);
    await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { relato: RAW } });
    expect((await repo.leer(c.id))?.respuestas.relato).toBe('A'.repeat(4000));
  });

  it.each([false, true])('alta tipada e idempotente=%s: nunca persiste el texto crudo', async idempotente => {
    registrar();
    const almacen = crearAlmacenMemoria(ahora);
    const repo = variante === 'memoria' ? crearRepositorioMemoria({ ahora }) : crearRepositorioRedis(almacen, { ahora });
    const opciones = idempotente ? { claveIdempotencia: 'texto-persona-idempotente-0001' } : undefined;
    const c = await repo.crear(nuevo(), opciones);
    expect(c.relatoEscrito).toBe(LIMPIO);
    expect(await repo.leerEventos(c.id)).toEqual([]);
    await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { relato: RAW, reconoceComercio: 'si' } });
    const guardado = (await repo.leer(c.id))!;
    expect(guardado).toMatchObject({ relatoEscrito: LIMPIO, respuestas: { relato: LIMPIO }, versionDatos: 1, enviosDatos: 1, corridas: 0 });
    expect(JSON.stringify(guardado)).not.toContain('SECRETO');
    expect(JSON.stringify(resumenDeCaso(guardado, 'https://ejemplo.test'))).not.toContain('SECRETO');
    for (const clave of almacen.claves()) expect(await almacen.get(clave)).not.toContain('SECRETO');
  });

  it('asignar otro tipo reescribe ambos relatos antes de la escritura atómica y los eventos', async () => {
    registrar();
    const repo = variante === 'memoria' ? crearRepositorioMemoria({ ahora }) : crearRepositorioRedis(crearAlmacenMemoria(ahora), { ahora });
    const c = await repo.crear(nuevo('defecto'));
    await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { relato: RAW } });
    expect((await repo.leer(c.id))!.relatoEscrito).toBe(RAW); // Legacy/default policy stays untouched.
    const cambiado = await repo.guardar(c.id, { tipo: 'cobro' });
    expect(cambiado.relatoEscrito).toBe(LIMPIO);
    expect(cambiado.respuestas.relato).toBe(LIMPIO);
    const inicio = await repo.iniciarCorrida(c.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    await repo.agregarEvento(c.id, inicio.runId, { tipo: 'agente.paso', agente: 'escucha', texto: cambiado.relatoEscrito!, herramienta: null, enlace: null });
    expect(JSON.stringify(await repo.leerEventos(c.id))).not.toContain('SECRETO');
  });

  it('sin gancho conserva texto y trim previo para defecto, vuelo y plazos', async () => {
    const repo = variante === 'memoria' ? crearRepositorioMemoria({ ahora }) : crearRepositorioRedis(crearAlmacenMemoria(ahora), { ahora });
    for (const tipo of ['defecto', 'vuelo', 'plazos', 'retracto'] as const) {
      const c = await repo.crear(nuevo(tipo));
      expect(c.relatoEscrito).toBe(RAW);
      await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { relato: `  ${RAW}  ` } });
      expect(await repo.leer(c.id)).toMatchObject({ relatoEscrito: RAW, respuestas: { relato: RAW } });
    }
  });

  it('un error del gancho no se registra ni repite el texto privado', async () => {
    registrar(() => { throw new Error(RAW); });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const repo = variante === 'memoria' ? crearRepositorioMemoria({ ahora }) : crearRepositorioRedis(crearAlmacenMemoria(ahora), { ahora });
    const error = await repo.crear(nuevo()).catch((e: unknown) => e);
    expect(error).toMatchObject({ codigo: 'DATOS_INVALIDOS' });
    expect(String(error)).not.toContain('SECRETO');
    expect(error).not.toHaveProperty('cause');
    expect(log).not.toHaveBeenCalled();
  });
});

it.each([false, true])('clasificación/elección manual=%s: el plan previo al caso también se guarda saneado', async manual => {
  registrar();
  let ms = ahora().getTime();
  const reloj = () => new Date(ms);
  const almacen = crearAlmacenMemoria(reloj);
  const repo = crearRepositorioRedis(almacen, { ahora: reloj });
  const c = crearContenedorFalso({ ahora: reloj, correoSilencioso: true });
  const contenedor: Contenedor = { ...c, servicios: { ...c.servicios, casos: repo } };
  const entradas = crearRepositorioEntradas(almacen, reloj);
  const clasificacion = { tipo: manual ? 'otro' as const : 'estado_cuenta' as const, confianza: manual ? 0.2 : 0.99, pais: 'MX' as const,
    paisOrigen: 'documento' as const, senales: [], resumen: 'Documento de prueba' };
  const servicio = crearServicioEntradas({ repo: entradas, clasificar: async () => clasificacion, contenedor,
    banderas: { SUSCRIPCIONES: false, VUELOS: false, COBROS: true, PLAZOS: false,
      PAISES_HABILITADOS: ['MX'], PLAZOS_PAISES: ['MX'], COBROS_PAISES: ['MX'] } });
  const entrada = await servicio.crear({ mime: 'image/png', bytes: new Uint8Array([1]) }, 'documento.png');
  const crear = vi.spyOn(repo, 'crear').mockRejectedValueOnce(new Error('Falla antes de crear caso'));
  const datos = { relato: RAW, ...(manual ? { tipoElegido: 'estado_cuenta' as const } : {}) };
  await expect(servicio.iniciar(entrada.id, datos, 'ip')).rejects.toThrow('Falla antes de crear caso');
  expect(JSON.parse((await almacen.get(`entrada-inicio:${entrada.id}`))!).relatoEscrito).toBe(LIMPIO);
  expect(almacen.restante(`entrada-inicio:${entrada.id}`)).toBe(VIDA_ENTRADA_MS);
  for (const clave of almacen.claves()) expect(await almacen.get(clave)).not.toContain('SECRETO');
  const resultado = await servicio.iniciar(entrada.id, datos, 'ip');
  expect((await repo.leer(resultado.resultado.id))!.relatoEscrito).toBe(LIMPIO);
  expect(await almacen.get(`entrada-inicio:${entrada.id}`)).toBeNull();
  expect(crear).toHaveBeenCalledTimes(2);
  ms += VIDA_ENTRADA_MS;
  expect(await almacen.get(`entrada:${entrada.id}`)).toBeNull();
});
