// Flujo de punta a punta por HTTP, contra el servidor con USE_FAKES=1.
// Es la parte del paquete 4 que no depende de las pantallas: los mismos pasos que hace la página.
import { expect, test } from '@playwright/test';
import { ESTADOS_CON_CARTA, type EventoCaso } from '@/contracts';
import {
  BUZON_DEMO, CANAL_REAL, ESPERA_MAXIMA_RECORDATORIO_S, MOTIVO_SIN_RECORDATORIO_CORTO, PERSONA, SECUENCIA_ESPERADA,
  aprobacion, aprobar, casoListo, codigoDe, crearCaso, crearCasoCrudo, firma, hastaTerminar, leer, procesar,
  responder, segundosParaElRecordatorio, sondearHasta,
} from './apoyo/caso';

test.describe.configure({ mode: 'parallel' });

const indice = (eventos: EventoCaso[], f: string) => eventos.findIndex(e => firma(e) === f);

test.describe('API · caso de México con servicios falsos', () => {
  test('crear → procesar → sondeo → aprobar → seguimiento → escalado', async ({ request }) => {
    const id = await crearCaso(request);

    const recibido = await leer(request, id);
    expect(recibido.caso).toMatchObject({ estado: 'recibido', corridas: 0, runId: null, persona: PERSONA, pais: 'MX' });
    expect(recibido.eventos).toEqual([]);

    // Antes de la corrida no hay PDF ni aprobación (CA-16).
    expect((await request.get(`/api/casos/${id}/pdf`)).status()).toBe(409);
    const temprana = await aprobar(request, id);
    expect(temprana.status()).toBe(409);
    expect(await codigoDe(temprana)).toBe('ESTADO_INVALIDO');

    const inicio = await procesar(request, id);
    expect(inicio.status()).toBe(202);
    const { runId } = (await inicio.json()) as { runId: string };
    expect(runId).toBeTruthy();

    // CA-01: sin ninguna otra acción, el caso llega a listo_para_aprobar.
    const { caso: listo, eventos } = await hastaTerminar(request, id);
    expect(listo.estado, JSON.stringify(listo.error)).toBe('listo_para_aprobar');

    // El sondeo ve la secuencia completa, en orden, sin saltos y de una sola corrida.
    expect(eventos.map(e => e.seq)).toEqual(eventos.map((_, i) => i + 1));
    expect(eventos.map(firma)).toEqual(SECUENCIA_ESPERADA);
    expect(eventos.every(e => e.runId === runId)).toBe(true);

    // CA-11: Lector y Escucha a la vez; Derechos y Detective a la vez.
    for (const [a, b] of [['lector', 'escucha'], ['derechos', 'detective']] as const) {
      const ultimoInicio = Math.max(indice(eventos, `agente.inicio ${a}`), indice(eventos, `agente.inicio ${b}`));
      const primerResultado = Math.min(indice(eventos, `agente.resultado ${a}`), indice(eventos, `agente.resultado ${b}`));
      expect(ultimoInicio, `${a} y ${b} empiezan antes de que termine cualquiera`).toBeLessThan(primerResultado);
    }

    // CA-09: los pasos con herramienta traen su dato; el que abre una página trae el enlace.
    const pasos = eventos.filter(e => e.tipo === 'agente.paso');
    expect(pasos.map(p => p.herramienta)).toEqual(
      ['ver_imagen', 'consultar_ley', 'buscar_web', 'calcular_plazo', 'leer_pagina', 'validar'],
    );
    expect(pasos.find(p => p.herramienta === 'leer_pagina')?.enlace).toMatch(/^https:\/\/centrodeayuda\.coppel\.com/);

    // Resultado del caso de demo (docs/spec/01-guion-demo.md).
    expect(listo).toMatchObject({
      runId, corridas: 1, tieneAudio: false, error: null, envio: null, seguimiento: null,
      hechos: { tienda: 'Coppel', precio: 8999, moneda: 'MXN', fechaCompra: '2026-11-21', fechaRecepcion: '2026-11-23', peticion: 'cambio' },
      derecho: { escenario: 'dentro_de_plazo', normaPrincipal: 'mx-art82', normasApoyo: ['mx-art92', 'mx-art93'], fechaLimite: '2027-01-23' },
      canal: { tipo: 'correo', correo: CANAL_REAL, verificado: true },
      carta: { version: 1, normasCitadas: ['mx-art82', 'mx-art92', 'mx-art93'] },
      revision: { aprobada: true },
      escalamiento: { organismo: 'PROFECO', via: 'concilianet', portalNombre: 'Concilianet' },
    });
    expect(listo.normas.map(n => n.id)).toEqual(['mx-art82', 'mx-art92', 'mx-art93']);

    // PDF disponible desde listo_para_aprobar.
    const pdf = await request.get(`/api/casos/${id}/pdf`);
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toBe('application/pdf');
    expect(pdf.headers()['content-disposition']).toBe('inline; filename="reclamo-coppel.pdf"');
    expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');

    // Otra versión de la carta → 409, y sigue sin enviarse nada.
    const otraVersion = await aprobar(request, id, 2);
    expect(otraVersion.status()).toBe(409);
    expect(await codigoDe(otraVersion)).toBe('ESTADO_INVALIDO');
    expect((await leer(request, id)).caso).toMatchObject({ estado: 'listo_para_aprobar', envio: null });

    // CA-03: una sola acción, «Aprobar y enviar».
    const respuestaAprobacion = await aprobar(request, id);
    expect(await respuestaAprobacion.text()).not.toContain(BUZON_DEMO);
    const { caso: enviado, pasos: pasosEnvio } = await aprobacion(respuestaAprobacion);
    expect(pasosEnvio.map(p => [p.paso, p.ok])).toEqual([['pdf', true], ['correo', true], ['seguimiento', true]]);
    expect(enviado).toMatchObject({
      estado: 'enviado',
      envio: {
        modo: 'demo', cartaVersion: 1, canalMostrado: CANAL_REAL, asunto: listo.carta?.asunto,
        correo: { estado: 'hecho', clave: `correo:${id}:v1` },
      },
      seguimiento: { respuesta: 'pendiente', respondidoEn: null },
    });
    // The public transport snapshot exposes a placeholder, never the operational inbox.
    expect(enviado.envio?.para).toBe('buzon-de-prueba@example.invalid');
    expect(enviado.envio?.pdfSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(Date.parse(enviado.seguimiento!.programadoPara)).toBeGreaterThan(Date.parse(enviado.envio!.enviadoEn!));

    // Procesar un caso ya enviado no inicia nada.
    const tarde = await procesar(request, id);
    expect(tarde.status()).toBe(200);
    expect(await tarde.json()).toEqual({ runId });

    // «No me han respondido» → escalado, con el texto para Profeco de la misma corrida (CA-08).
    const r = await responder(request, id, 'sin_respuesta');
    expect(r.status()).toBe(200);
    const { caso: escalado } = (await r.json()) as { caso: typeof enviado };
    expect(escalado).toMatchObject({ estado: 'escalado', seguimiento: { respuesta: 'sin_respuesta' } });
    expect(escalado.escalamiento).toEqual(listo.escalamiento);
    expect(escalado.escalamiento?.texto).toContain('[TU DOMICILIO]');
    expect(escalado.escalamiento?.texto).toContain(PERSONA.nombre);
    expect(escalado.escalamiento?.portalUrl).toMatch(/^https:\/\/concilianet\.profeco\.gob\.mx\//);

    // Repetir la misma respuesta devuelve el caso tal cual; cambiarla, no.
    const otraVez = await responder(request, id, 'sin_respuesta');
    expect(((await otraVez.json()) as { caso: unknown }).caso).toEqual(escalado);
    const cambio = await responder(request, id, 'resuelto');
    expect(cambio.status()).toBe(409);
    expect(await codigoDe(cambio)).toBe('ESTADO_INVALIDO');

    // El PDF sigue disponible en todos los estados posteriores.
    expect(ESTADOS_CON_CARTA).toContain('escalado');
    expect((await request.get(`/api/casos/${id}/pdf`)).status()).toBe(200);
  });

  test('recargar a mitad de la corrida no la interrumpe ni la duplica (CA-21)', async ({ request }) => {
    const id = await crearCaso(request);
    const inicio = await procesar(request, id);
    expect(inicio.status()).toBe(202);
    const { runId } = (await inicio.json()) as { runId: string };

    // La página sondea hasta ver trabajar a la segunda pareja de agentes…
    const antes: EventoCaso[] = [];
    const mitad = await sondearHasta(request, id, (_, e) => e.some(x => firma(x) === 'agente.inicio derechos'), { eventos: antes });
    expect(mitad.caso).toMatchObject({ estado: 'procesando', runId, corridas: 1, carta: null });

    // …y se recarga. La página nueva encuentra el caso en `procesando`, así que NO llama a `procesar`
    // (solo `recibido` lo dispara): recupera la misma corrida y sus eventos con una lectura completa.
    const despues = await leer(request, id);
    expect(despues.caso).toMatchObject({ estado: 'procesando', runId, corridas: 1 });
    expect(despues.eventos.length).toBeGreaterThanOrEqual(antes.length);
    expect(despues.eventos.slice(0, antes.length)).toEqual(antes); // no se borró ni se reinició nada
    expect(despues.eventos.every(e => e.runId === runId)).toBe(true);

    // Idempotencia de la API: aunque alguien repita `procesar` con la corrida viva, no inicia otra.
    const repetido = await procesar(request, id);
    expect(repetido.status()).toBe(200);
    expect(await repetido.json()).toEqual({ runId });
    // Misma corrida y una sola. Con el servidor cargado, la corrida puede haber terminado entre las
    // peticiones anteriores y esta lectura: el estado final se exige más abajo, tras esperar a que termine.
    const trasRepetir = (await leer(request, id)).caso;
    expect(trasRepetir).toMatchObject({ runId, corridas: 1 });
    expect(['procesando', 'listo_para_aprobar']).toContain(trasRepetir.estado);

    const { caso, eventos } = await hastaTerminar(request, id, [...despues.eventos]);
    expect(caso).toMatchObject({ estado: 'listo_para_aprobar', runId, corridas: 1 });
    expect(eventos.map(firma)).toEqual(SECUENCIA_ESPERADA); // una sola secuencia, sin eventos repetidos
    expect(eventos.every(e => e.runId === runId)).toBe(true);

    // Repetir `procesar` con el caso ya listo tampoco inicia otra corrida.
    const tarde = await procesar(request, id);
    expect(tarde.status()).toBe(200);
    expect((await leer(request, id)).caso.corridas).toBe(1);
  });

  test('dos `procesar` a la vez inician una sola corrida', async ({ request }) => {
    const id = await crearCaso(request);
    const [a, b] = await Promise.all([procesar(request, id), procesar(request, id)]);
    expect([a.status(), b.status()].sort()).toEqual([200, 202]);
    expect(await a.json()).toEqual(await b.json());
    const { caso, eventos } = await hastaTerminar(request, id);
    expect(caso).toMatchObject({ estado: 'listo_para_aprobar', corridas: 1 });
    expect(eventos.map(firma)).toEqual(SECUENCIA_ESPERADA);
  });

  test('aprobar dos veces, a la vez y después, envía un solo correo (CA-05)', async ({ request }) => {
    const { id } = await casoListo(request);

    // Doble toque o dos pestañas: dos peticiones simultáneas.
    const [a, b] = await Promise.all([aprobar(request, id), aprobar(request, id)]);
    const estados = [a.status(), b.status()].sort();
    expect(estados[0]).toBe(200);
    expect([200, 409]).toContain(estados[1]);
    for (const r of [a, b]) if (r.status() === 409) expect(await codigoDe(r)).toBe('ENVIO_EN_CURSO');

    // Todas las respuestas 200 de la carrera traen el mismo envío y el mismo recordatorio.
    const simultaneas = [];
    for (const r of [a, b]) if (r.status() === 200) {
      expect(await r.text()).not.toContain(BUZON_DEMO);
      simultaneas.push(await aprobacion(r));
    }
    const primero = simultaneas[0]!.caso;
    expect(primero).toMatchObject({
      estado: 'enviado',
      envio: { para: 'buzon-de-prueba@example.invalid', correo: { estado: 'hecho', clave: `correo:${id}:v1` } },
    });
    expect(primero.envio?.correo.idProveedor).toBeTruthy();
    for (const { caso, pasos } of simultaneas) {
      expect(caso.estado).toBe('enviado');
      expect(caso.envio).toEqual(primero.envio);
      expect(caso.seguimiento).toEqual(primero.seguimiento);
      expect(pasos.every(p => p.ok)).toBe(true);
    }

    // Las aprobaciones posteriores devuelven el envío existente: mismo correo, misma fecha, mismo recordatorio.
    for (let i = 0; i < 2; i += 1) {
      const { caso, pasos } = await aprobacion(await aprobar(request, id));
      expect(caso.envio).toEqual(primero.envio);
      expect(caso.seguimiento).toEqual(primero.seguimiento);
      expect(pasos.every(p => p.ok)).toBe(true);
    }
    // Con otra versión de carta tampoco se reenvía: devuelve lo que ya salió.
    const { caso: conOtra } = await aprobacion(await aprobar(request, id, 7));
    expect(conOtra.envio).toEqual(primero.envio);

    const final = (await leer(request, id)).caso;
    expect(final.envio).toEqual(primero.envio);
    expect(final.seguimiento).toEqual(primero.seguimiento);
  });

  test('llegada la fecha, la lectura pasa sola a «toca seguimiento» (CA-07)', async ({ request }) => {
    const { id } = await casoListo(request);
    await aprobacion(await aprobar(request, id));
    const enviado = await leer(request, id);
    const faltan = segundosParaElRecordatorio(enviado);
    test.skip(faltan > ESPERA_MAXIMA_RECORDATORIO_S, MOTIVO_SIN_RECORDATORIO_CORTO);

    expect(enviado.caso.estado).toBe('enviado');
    const { caso } = await sondearHasta(request, id, l => l.caso.estado !== 'enviado', { cadaMs: 1000, maximoMs: (faltan + 10) * 1000 });
    expect(caso.estado).toBe('toca_seguimiento');
    expect(caso.seguimiento?.respuesta).toBe('pendiente');

    // Aprobar otra vez en este estado no reenvía nada.
    expect((await aprobacion(await aprobar(request, id))).caso.envio).toEqual(enviado.caso.envio);

    const r = await responder(request, id, 'resuelto');
    expect(r.status()).toBe(200);
    expect(((await r.json()) as { caso: { estado: string } }).caso.estado).toBe('resuelto');
    expect((await responder(request, id, 'sin_respuesta')).status()).toBe(409);
  });

  test('«Sí, se resolvió» antes de la fecha cierra el caso y cancela el aviso pendiente', async ({ request }) => {
    const { id } = await casoListo(request);
    const { caso: enviado } = await aprobacion(await aprobar(request, id));
    const r = await responder(request, id, 'resuelto');
    expect(r.status()).toBe(200);
    const { caso } = (await r.json()) as { caso: typeof enviado };
    expect(caso).toMatchObject({ estado: 'resuelto', seguimiento: { respuesta: 'resuelto' } });
    expect(caso.seguimiento?.respondidoEn).toBeTruthy();
    // El aviso solo existe si el correo de la persona está en ALLOWED_RECIPIENTS.
    if (enviado.seguimiento?.aviso) expect(caso.seguimiento?.aviso?.estado).toBe('cancelado');
    else expect(caso.seguimiento?.aviso).toBeNull();
    expect((await leer(request, id)).caso.estado).toBe('resuelto');
  });
});

test.describe('API · errores con la forma acordada', () => {
  test('404 CASO_NO_EXISTE en todas las rutas del caso', async ({ request }) => {
    const id = 'no-existe';
    const respuestas = await Promise.all([
      request.get(`/api/casos/${id}`),
      procesar(request, id),
      aprobar(request, id),
      request.get(`/api/casos/${id}/pdf`),
      responder(request, id, 'resuelto'),
    ]);
    for (const r of respuestas) {
      expect(r.status(), r.url()).toBe(404);
      expect(await r.json()).toEqual({ error: { codigo: 'CASO_NO_EXISTE', mensaje: 'No encontramos este reclamo.' } });
    }
  });

  test('400 DATOS_INVALIDOS al crear con datos incompletos', async ({ request }) => {
    const invalidos = [
      crearCasoCrudo(request, { nombre: 'M' }),
      crearCasoCrudo(request, { correo: 'no-es-correo' }),
      crearCasoCrudo(request, { relato: 'muy corto' }),
      crearCasoCrudo(request, { relato: undefined }),
      crearCasoCrudo(request, { pais: 'AR' }),
      crearCasoCrudo(request, {}, null),
      crearCasoCrudo(request, {}, { name: 'ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-') }),
    ];
    for (const r of await Promise.all(invalidos)) {
      expect(r.status()).toBe(400);
      expect(await r.json()).toEqual({
        error: { codigo: 'DATOS_INVALIDOS', mensaje: 'Falta un dato. Revisa tu nombre, tu correo y la foto.' },
      });
    }
  });

  test('413 ARCHIVO_GRANDE con una foto de más de 1 MB', async ({ request }) => {
    const r = await crearCasoCrudo(request, {}, { name: 'ticket.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(1_000_001) });
    expect(r.status()).toBe(413);
    expect(await codigoDe(r)).toBe('ARCHIVO_GRANDE');
  });

  test('400 con cuerpo o parámetros inválidos', async ({ request }) => {
    const id = await crearCaso(request);
    expect((await aprobar(request, id, 'uno')).status()).toBe(400);
    expect((await request.post(`/api/casos/${id}/aprobar`)).status()).toBe(400);
    expect((await responder(request, id, 'quizas')).status()).toBe(400);
    expect((await request.get(`/api/casos/${id}?desde=abc`)).status()).toBe(400);
    // Un caso recién creado no admite seguimiento.
    expect((await responder(request, id, 'resuelto')).status()).toBe(409);
  });
});
