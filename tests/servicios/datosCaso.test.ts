import { describe, expect, it } from 'vitest';
import { type NuevoCaso, type RepositorioCasos } from '@/contracts';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRegistroTipos, datosFaltantes, exigirDatosCompletos, type DatosTipo } from '@/services/tipos';

const T0 = Date.parse('2026-12-12T15:00:00.000Z');
const nuevo: NuevoCaso = { persona: null, pais: 'MX', relatoEscrito: 'Mi compra tiene un problema.',
  boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null };
const crear = (tipo: string) => tipo === 'memoria' ? crearRepositorioMemoria({ ahora: () => new Date(T0) })
  : crearRepositorioRedis(crearAlmacenMemoria(() => new Date(T0)), { ahora: () => new Date(T0) });

async function fallar(repo: RepositorioCasos, id: string): Promise<void> {
  const r = await repo.iniciarCorrida(id);
  if (r.resultado !== 'iniciada') throw new Error('No inició');
  await repo.cerrarCorrida(id, r.runId, { estado: 'error', error: { codigo: 'ERROR_INTERNO', agente: null, mensaje: 'Prueba' } });
}

describe.each(['memoria', 'redis'])('R17 atómico (%s)', tipo => {
  it('fechaVuelo usa la acumulación y el recálculo no consume otro reintento', async () => {
    const repo = crear(tipo);
    const c = await repo.crear({ ...nuevo, tipo: 'vuelo' });
    await fallar(repo, c.id);
    await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { fechaVuelo: '2026-12-10' } });
    await fallar(repo, c.id);
    expect(await repo.leer(c.id)).toMatchObject({ corridas: 1, versionDatos: 1, enviosDatos: 1,
      respuestas: { fechaVuelo: '2026-12-10' } });
    await expect(repo.guardarDatos(c.id, { versionEsperada: 1, respuestas: { fechaVuelo: '2026-02-30' } })).rejects.toThrow();
    expect((await repo.leer(c.id))!.versionDatos).toBe(1);
  });
  it('acumula respuestas y cambia país sin borrar respuestas ni gastar corridas', async () => {
    const repo = crear(tipo);
    const c = await repo.crear(nuevo);
    const a = await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { precioBoleto: 1749 } });
    expect(a).toMatchObject({ versionDatos: 1, enviosDatos: 1, corridas: 0, respuestas: { precioBoleto: 1749 } });
    const b = await repo.guardarDatos(c.id, { versionEsperada: 1, respuestas: { pais: 'CL', fechaEntrega: '2026-12-10' } });
    expect(b).toMatchObject({ pais: 'CL', versionDatos: 2, corridas: 0,
      respuestas: { precioBoleto: 1749, pais: 'CL', fechaEntrega: '2026-12-10' }, derecho: null, carta: null, hechos: null });
  });

  it('dos pestañas con la misma versión: una escritura y un 409, sin mezcla de respuestas', async () => {
    const repo = crear(tipo);
    const c = await repo.crear(nuevo);
    const resultados = await Promise.allSettled([
      repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { precioBoleto: 1749 } }),
      repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { minutosRetraso: 180 } }),
    ]);
    expect(resultados.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.find(r => r.status === 'rejected')).toMatchObject({ reason: { codigo: 'VERSION_DESACTUALIZADA' } });
    const guardado = (await repo.leer(c.id))!;
    expect(guardado.versionDatos).toBe(1);
    expect(Object.keys(guardado.respuestas)).toHaveLength(1);
  });

  it('el noveno envío se rechaza y el presupuesto de reintentos sigue intacto', async () => {
    const repo = crear(tipo);
    const c = await repo.crear(nuevo);
    for (let i = 0; i < 8; i++) await repo.guardarDatos(c.id, { versionEsperada: i, respuestas: { minutosRetraso: i } });
    await expect(repo.guardarDatos(c.id, { versionEsperada: 8, respuestas: { causa: 'tecnica' } })).rejects.toMatchObject({ codigo: 'LIMITE_DATOS' });
    expect(await repo.leer(c.id)).toMatchObject({ versionDatos: 8, enviosDatos: 8, corridas: 0 });
    expect((await repo.iniciarCorrida(c.id)).resultado).toBe('iniciada');
    expect((await repo.leer(c.id))!.corridas).toBe(1);
  });

  it('recalcular por datos no cuenta como reintento; fallar y reintentar sin datos sí cuenta', async () => {
    const repo = crear(tipo);
    const c = await repo.crear(nuevo);
    await fallar(repo, c.id);
    await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { pais: 'CL' } });
    await fallar(repo, c.id);
    expect((await repo.leer(c.id))!.corridas).toBe(1);
    await fallar(repo, c.id);
    expect((await repo.leer(c.id))!.corridas).toBe(2);
    await fallar(repo, c.id);
    expect((await repo.iniciarCorrida(c.id)).resultado).toBe('sin_reintentos');
  });

  it('una corrida o una aprobación viva excluyen la modificación de datos', async () => {
    const repo = crear(tipo);
    const c = await repo.crear(nuevo);
    const token = await repo.tomarCandadoEnvio(c.id);
    await expect(repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { pais: 'CL' } })).rejects.toMatchObject({ codigo: 'ENVIO_EN_CURSO' });
    await repo.soltarCandadoEnvio(c.id, token!);
    await repo.iniciarCorrida(c.id);
    await expect(repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { pais: 'CL' } })).rejects.toMatchObject({ codigo: 'CORRIDA_EN_CURSO' });
    expect((await repo.leer(c.id))!.versionDatos).toBe(0);
  });
});

it('R17 conserva TTL y rechaza archivos y claves no declaradas en respuestas JSON', async () => {
  const almacen = crearAlmacenMemoria(() => new Date(T0));
  const repo = crearRepositorioRedis(almacen, { ahora: () => new Date(T0) });
  const c = await repo.crear(nuevo);
  const ttl = almacen.restante(`caso:${c.id}`);
  await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { precioBoleto: 1749 } });
  expect(almacen.restante(`caso:${c.id}`)).toBe(ttl);
  const peticion = { versionEsperada: 1, respuestas: { audio: { bytes: [1] } } };
  await expect(repo.guardarDatos(c.id, peticion as never)).rejects.toThrow();
});

it('ModuloTipo declara preguntas antes de iniciar trabajo caro', async () => {
  const repo = crear('memoria');
  const c = await repo.crear(nuevo);
  const modulo: DatosTipo = { tipo: 'defecto', datosFaltantes: caso => caso.respuestas.fechaEntrega ? []
    : [{ campo: 'fechaEntrega', pregunta: '¿Cuándo lo recibiste?' }] };
  expect(crearRegistroTipos([modulo]).get('defecto')).toBe(modulo);
  expect(() => crearRegistroTipos([modulo, modulo])).toThrow();
  expect(datosFaltantes(c, modulo)).toHaveLength(1);
  expect(() => exigirDatosCompletos(c, modulo)).toThrow();
  expect((await repo.leer(c.id))!.corridas).toBe(0);
  const completo = await repo.guardarDatos(c.id, { versionEsperada: 0, respuestas: { fechaEntrega: '2026-12-10' } });
  expect(() => exigirDatosCompletos(completo, modulo)).not.toThrow();
});
