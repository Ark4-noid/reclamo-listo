import { describe, expect, it } from 'vitest';
import { CorridaObsoleta, TransicionInvalida } from '@/contracts';
import { crearPdfSimple, crearRepositorioMemoria, casoEjemplo, casoEjemploEnviado, resultadoEjemplo, aWinAnsi } from '@/fakes';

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
    await expect(repo.cerrarCorrida(id, primera.runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() }))
      .rejects.toBeInstanceOf(CorridaObsoleta); // tampoco puede cerrar la corrida vigente
    expect(await repo.iniciarCorrida(id)).toEqual({ resultado: 'en_curso', runId: segunda.runId });
    expect(await repo.leer(id)).toMatchObject({ corridas: 2, runId: segunda.runId });
  });

  it('cerrarCorrida guarda resultado, estado y eventos terminales en un solo paso, y libera el candado', async () => {
    const { repo } = preparar();
    const { id } = await repo.crear(nuevo);
    const corrida = await repo.iniciarCorrida(id);
    if (corrida.resultado !== 'iniciada') throw new Error('debía iniciar');
    await repo.agregarEvento(id, corrida.runId, { tipo: 'caso.estado', estado: 'procesando' });

    const cerrado = await repo.cerrarCorrida(id, corrida.runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() });
    expect(cerrado).toMatchObject({ estado: 'listo_para_aprobar', runId: corrida.runId, error: null });
    expect(cerrado.carta).not.toBeNull();
    const eventos = await repo.leerEventos(id);
    expect(eventos.map(e => [e.seq, e.tipo])).toEqual([[1, 'caso.estado'], [2, 'caso.estado'], [3, 'caso.listo']]);
    expect(eventos[1]).toMatchObject({ estado: 'listo_para_aprobar', runId: corrida.runId });

    // Después del cierre no entra nada más de esa corrida: ni eventos, ni cambios, ni otro cierre.
    await expect(repo.agregarEvento(id, corrida.runId, { tipo: 'caso.listo' })).rejects.toBeInstanceOf(CorridaObsoleta);
    await expect(repo.guardarEnCorrida(id, corrida.runId, { relato: null })).rejects.toBeInstanceOf(CorridaObsoleta);
    await expect(repo.cerrarCorrida(id, corrida.runId, {
      estado: 'error', error: { codigo: 'ERROR_INTERNO', mensaje: 'x', agente: null },
    })).rejects.toBeInstanceOf(CorridaObsoleta);
    expect((await repo.leerEventos(id)).map(e => e.tipo)).not.toContain('caso.error');
    expect(await repo.iniciarCorrida(id)).toEqual({ resultado: 'ya_lista' });
  });

  it('si el cierre falla no queda ningún evento terminal ni cambio; después se puede cerrar en error', async () => {
    const { repo } = preparar();
    const { id } = await repo.crear(nuevo);
    const corrida = await repo.iniciarCorrida(id);
    if (corrida.resultado !== 'iniciada') throw new Error('debía iniciar');
    await repo.agregarEvento(id, corrida.runId, { tipo: 'caso.estado', estado: 'procesando' });

    const incompleto = { ...resultadoEjemplo(), carta: null };
    await expect(repo.cerrarCorrida(id, corrida.runId, { estado: 'listo_para_aprobar', cambios: incompleto })).rejects.toThrow();
    expect(await repo.leer(id)).toMatchObject({ estado: 'procesando', hechos: null, carta: null });
    expect((await repo.leerEventos(id)).map(e => e.tipo)).toEqual(['caso.estado']);
    expect(await repo.iniciarCorrida(id)).toEqual({ resultado: 'en_curso', runId: corrida.runId }); // el candado sigue tomado

    const error = { codigo: 'CARTA_NO_VALIDA' as const, mensaje: 'No pudimos dejar la carta en condiciones de enviarse.', agente: 'revisor' as const };
    expect(await repo.cerrarCorrida(id, corrida.runId, { estado: 'error', error })).toMatchObject({ estado: 'error', error });
    const eventos = await repo.leerEventos(id);
    expect(eventos.map(e => e.tipo)).toEqual(['caso.estado', 'caso.error']);
    expect(eventos[1]).toMatchObject({ codigo: 'CARTA_NO_VALIDA', texto: error.mensaje });
    const reintento = await repo.iniciarCorrida(id);
    expect(reintento.resultado).toBe('iniciada'); // el candado quedó libre
  });

  it('cerrarCorrida es la única vía para salir de procesando', async () => {
    const { repo } = preparar();
    const { id } = await repo.crear(nuevo);
    const corrida = await repo.iniciarCorrida(id);
    if (corrida.resultado !== 'iniciada') throw new Error('debía iniciar');
    const completo = { ...resultadoEjemplo(), estado: 'listo_para_aprobar' as const };
    await expect(repo.guardarEnCorrida(id, corrida.runId, completo)).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(repo.guardar(id, completo)).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(repo.guardar(id, { estado: 'error' })).rejects.toBeInstanceOf(TransicionInvalida);
    expect(await repo.leer(id)).toMatchObject({ estado: 'procesando', carta: null });
    expect(await repo.leerEventos(id)).toEqual([]);
  });

  it('rechaza transiciones inválidas y casos que rompen los invariantes', async () => {
    const { repo } = preparar();
    const { id } = await repo.crear(nuevo);
    await expect(repo.guardar(id, { estado: 'enviado' })).rejects.toBeInstanceOf(TransicionInvalida);
    await expect(repo.guardar(id, { estado: 'resuelto' })).rejects.toBeInstanceOf(TransicionInvalida);
    const corrida = await repo.iniciarCorrida(id);
    if (corrida.resultado !== 'iniciada') throw new Error('debía iniciar');
    await expect(repo.guardarEnCorrida(id, corrida.runId, { estado: 'enviado' })).rejects.toBeInstanceOf(TransicionInvalida);
    expect(await repo.leer(id)).toMatchObject({ estado: 'procesando' });
  });

  it('el candado de envío es exclusivo y vence a los 60 s', async () => {
    const { repo, avanzar } = preparar();
    const { id } = await repo.crear(nuevo);
    const primero = await repo.tomarCandadoEnvio(id);
    expect(primero).toEqual(expect.any(String));
    expect(await repo.tomarCandadoEnvio(id)).toBeNull();
    avanzar(61);
    const segundo = await repo.tomarCandadoEnvio(id);
    expect(segundo).toEqual(expect.any(String));
    // El token vencido no suelta el candado que otra petición tomó después.
    await repo.soltarCandadoEnvio(id, primero!);
    expect(await repo.tomarCandadoEnvio(id)).toBeNull();
    await repo.soltarCandadoEnvio(id, segundo!);
    expect(await repo.tomarCandadoEnvio(id)).toEqual(expect.any(String));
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
    // Los campos que cambian durante la aprobación no alteran el PDF.
    const c = await pdf.generar(casoEjemploEnviado({ actualizadoEn: '2026-12-20T10:00:00.000Z' }));
    expect(Buffer.from(c).equals(Buffer.from(a))).toBe(true);
    const otraFecha = casoEjemplo();
    otraFecha.carta = { ...otraFecha.carta!, fecha: '2026-12-13' };
    expect(Buffer.from(await pdf.generar(otraFecha)).equals(Buffer.from(a))).toBe(false);
    expect(aWinAnsi('“¿Señor?” ¡Atención! — año… 😀')).toBe('"¿Señor?" ¡Atención! - año... ');
  });

  it('pagina un texto largo sin fallar', async () => {
    const largo = casoEjemplo();
    largo.carta = { ...largo.carta!, parrafoFalla: 'La pantalla dejó de encender. '.repeat(16).trim(), bloqueLey: 'El artículo dispone. '.repeat(44).trim() };
    const bytes = await crearPdfSimple().generar(largo);
    expect(bytes.byteLength).toBeGreaterThan(1000);
  });
});
