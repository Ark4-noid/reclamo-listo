import { describe, expect, it } from 'vitest';
import { CorridaObsoleta, TransicionInvalida } from '@/contracts';
import { crearPdfSimple, crearRepositorioMemoria, casoEjemplo, resultadoEjemplo, aWinAnsi } from '@/fakes';

const nuevo = {
  persona: { nombre: 'Mariana Torres', correo: 'mariana@example.com' },
  pais: 'MX' as const,
  relatoEscrito: 'Compré una pantalla y dejó de encender.',
  boleta: { mime: 'image/png' as const, bytes: new Uint8Array([1, 2, 3]) },
  audio: { mime: 'audio/webm', bytes: new Uint8Array([4, 5]) },
};

function preparar() {
  let ms = Date.parse('2026-12-12T15:00:00.000Z');
  const repo = crearRepositorioMemoria({ ahora: () => new Date(ms) });
  return { repo, avanzar: (segundos: number) => { ms += segundos * 1000; } };
}

describe('repositorio en memoria: mismos candados que el real', () => {
  it('iniciarCorrida concurrente entrega una sola corrida', async () => {
    const { repo } = preparar();
    const { id } = await repo.crear(nuevo);
    const resultados = await Promise.all([repo.iniciarCorrida(id), repo.iniciarCorrida(id), repo.iniciarCorrida(id)]);
    expect(resultados.map(r => r.resultado).sort()).toEqual(['en_curso', 'en_curso', 'iniciada']);
    expect(new Set(resultados.map(r => ('runId' in r ? r.runId : null))).size).toBe(1);
    expect(await repo.leer(id)).toMatchObject({ estado: 'procesando', corridas: 1 });
  });

  it('una escritura con runId viejo lanza CorridaObsoleta', async () => {
    const { repo, avanzar } = preparar();
    const { id } = await repo.crear(nuevo);
    const primera = await repo.iniciarCorrida(id);
    if (primera.resultado !== 'iniciada') throw new Error('debía iniciar');
    await repo.agregarEvento(id, primera.runId, { tipo: 'caso.estado', estado: 'procesando' });

    avanzar(151); // el candado venció: la función murió
    const segunda = await repo.iniciarCorrida(id);
    if (segunda.resultado !== 'iniciada') throw new Error('debía iniciar otra');
    expect(segunda.runId).not.toBe(primera.runId);
    expect(await repo.leerEventos(id)).toEqual([]); // borra los eventos previos

    await expect(repo.agregarEvento(id, primera.runId, { tipo: 'caso.listo' })).rejects.toBeInstanceOf(CorridaObsoleta);
    await expect(repo.guardarEnCorrida(id, primera.runId, { relato: null })).rejects.toBeInstanceOf(CorridaObsoleta);
    await repo.terminarCorrida(id, primera.runId); // no libera el candado de la corrida vigente
    expect(await repo.iniciarCorrida(id)).toEqual({ resultado: 'en_curso', runId: segunda.runId });
    expect(await repo.leer(id)).toMatchObject({ corridas: 2, runId: segunda.runId });
  });

  it('tras guardar el estado final no se aceptan más escrituras de la corrida', async () => {
    const { repo } = preparar();
    const { id } = await repo.crear(nuevo);
    const corrida = await repo.iniciarCorrida(id);
    if (corrida.resultado !== 'iniciada') throw new Error('debía iniciar');
    await repo.guardarEnCorrida(id, corrida.runId, { ...resultadoEjemplo(), estado: 'listo_para_aprobar' });
    await expect(repo.agregarEvento(id, corrida.runId, { tipo: 'caso.listo' })).rejects.toBeInstanceOf(CorridaObsoleta);
    await repo.terminarCorrida(id, corrida.runId);
    expect(await repo.iniciarCorrida(id)).toEqual({ resultado: 'ya_lista' });
  });

  it('rechaza transiciones inválidas y casos que rompen los invariantes', async () => {
    const { repo } = preparar();
    const { id } = await repo.crear(nuevo);
    await expect(repo.guardar(id, { estado: 'enviado' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(repo.guardar(id, { estado: 'resuelto' })).rejects.toBeInstanceOf(TransicionInvalida);
    const corrida = await repo.iniciarCorrida(id);
    if (corrida.resultado !== 'iniciada') throw new Error('debía iniciar');
    await expect(repo.guardarEnCorrida(id, corrida.runId, { estado: 'enviado' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(repo.guardarEnCorrida(id, corrida.runId, { estado: 'listo_para_aprobar' })).rejects.toThrow(); // sin carta
    expect(await repo.leer(id)).toMatchObject({ estado: 'procesando' });
  });

  it('el candado de envío es exclusivo y vence a los 60 s', async () => {
    const { repo, avanzar } = preparar();
    const { id } = await repo.crear(nuevo);
    expect(await repo.tomarCandadoEnvio(id)).toBe(true);
    expect(await repo.tomarCandadoEnvio(id)).toBe(false);
    avanzar(61);
    expect(await repo.tomarCandadoEnvio(id)).toBe(true);
    await repo.soltarCandadoEnvio(id);
    expect(await repo.tomarCandadoEnvio(id)).toBe(true);
  });

  it('guarda la boleta y borra el audio', async () => {
    const { repo } = preparar();
    const { id } = await repo.crear(nuevo);
    expect(await repo.leerBoleta(id)).toEqual({ mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) });
    expect((await repo.leerAudio(id))?.bytes).toEqual(new Uint8Array([4, 5]));
    await repo.borrarAudio(id);
    expect(await repo.leerAudio(id)).toBeNull();
    expect(await repo.leer('otro')).toBeNull();
  });
});

describe('PDF falso', () => {
  it('es determinista y conserva tildes, ñ, ¿ y ¡', async () => {
    const pdf = crearPdfSimple();
    const [a, b] = await Promise.all([pdf.generar(casoEjemplo()), pdf.generar(casoEjemplo())]);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
    expect(aWinAnsi('“¿Señor?” ¡Atención! — año… 😀')).toBe('"¿Señor?" ¡Atención! - año... ');
  });

  it('pagina un texto largo sin fallar', async () => {
    const largo = casoEjemplo();
    largo.carta = { ...largo.carta!, parrafoFalla: 'La pantalla dejó de encender. '.repeat(16).trim(), bloqueLey: 'El artículo dispone. '.repeat(44).trim() };
    const bytes = await crearPdfSimple().generar(largo);
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });
});
