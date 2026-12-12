import { describe, expect, it } from 'vitest';
import { Suscripcion, textoSolicitud, type ValidarSolicitud } from '@/contracts';
import { PERSONA_EJEMPLO } from '@/fakes';
import { T0 } from './ayudas';
import { BUZON, HORA, avisos, codigo, conAviso, leer, mensajero, preparar, solicitudes } from './bancoMensajero';

describe('decidir', () => {
  it('«Cancelar»: retira el aviso futuro, envía UN correo a DEMO_INBOX con copia a la persona y cierra', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.avanzar(20);
    const { suscripcion, pasos } = await mensajero().decidir(id, 'cancelar', b.deps);

    expect(b.resend.cancelados).toEqual(['re_1']);
    expect(solicitudes(b)).toHaveLength(1);
    const { mensaje, clave } = solicitudes(b)[0]!;
    expect(clave).toBe(`cancelacion:${id}`);
    expect(mensaje).toMatchObject({ to: BUZON, cc: PERSONA_EJEMPLO.correo, replyTo: PERSONA_EJEMPLO.correo, subject: suscripcion.solicitud!.asunto });
    expect(mensaje.scheduledAt).toBeUndefined();
    expect(mensaje.text).toContain(textoSolicitud(suscripcion.solicitud!));
    expect(mensaje.text).toContain('Demostración de Reclamo Listo');

    const momento = new Date(T0 + 20_000).toISOString();
    expect(suscripcion).toMatchObject({
      estado: 'solicitud_enviada',
      aviso: { correo: { estado: 'cancelado', idProveedor: 're_1' } },
      decision: { opcion: 'cancelar', en: momento, para: BUZON, correo: { estado: 'hecho', clave: `cancelacion:${id}`, idProveedor: 're_2', en: momento } },
    });
    expect(() => Suscripcion.parse(suscripcion)).not.toThrow();
    expect(pasos).toEqual([
      { paso: 'aviso', ok: true, texto: 'Aviso retirado' },
      { paso: 'solicitud', ok: true, texto: 'Solicitud enviada al buzón de prueba' },
    ]);
    expect(await leer(b, id)).toEqual(suscripcion);

    // Repetir devuelve el resultado existente, sin otro envío; la contraria se rechaza.
    expect((await mensajero().decidir(id, 'cancelar', b.deps)).suscripcion).toEqual(suscripcion);
    expect(await codigo(mensajero().decidir(id, 'mantener', b.deps))).toBe('DECISION_YA_TOMADA');
    expect(b.resend.llamadas).toHaveLength(2);
  });

  it('«Mantener»: retira el aviso futuro y cierra en la misma escritura, sin enviar nada', async () => {
    const b = preparar();
    const id = await conAviso(b);
    const { suscripcion, pasos } = await mensajero().decidir(id, 'mantener', b.deps);
    expect(b.resend.cancelados).toEqual(['re_1']);
    expect(suscripcion).toMatchObject({
      estado: 'mantenida', aviso: { correo: { estado: 'cancelado' } },
      decision: { opcion: 'mantener', para: null, asunto: null, correo: null },
    });
    expect(pasos).toEqual([{ paso: 'aviso', ok: true, texto: 'Aviso retirado' }]);
    expect(solicitudes(b)).toHaveLength(0);
    expect((await mensajero().decidir(id, 'mantener', b.deps)).suscripcion).toEqual(suscripcion);
    expect(await codigo(mensajero().decidir(id, 'cancelar', b.deps))).toBe('DECISION_YA_TOMADA');
    expect(b.resend.cancelados).toEqual(['re_1']);
  });

  it('un aviso que ya salió (instante pasado) no se toca', async () => {
    for (const opcion of ['cancelar', 'mantener'] as const) {
      const b = preparar();
      const id = await conAviso(b);
      b.avanzar(120);
      const { suscripcion, pasos } = await mensajero().decidir(id, opcion, b.deps);
      expect(b.resend.cancelados).toEqual([]);
      expect(suscripcion.aviso!.correo).toMatchObject({ estado: 'hecho', idProveedor: 're_1' });
      expect(pasos[0]).toEqual({ paso: 'aviso', ok: true, texto: 'El aviso ya había salido' });
    }
  });

  it('falla transitoria al cancelar el aviso: CORREO_FALLO y nada guardado; la misma solicitud se repite', async () => {
    for (const opcion of ['cancelar', 'mantener'] as const) {
      const b = preparar();
      const id = await conAviso(b);
      const antes = await leer(b, id);
      b.fallarCancelar(503);
      expect(await codigo(mensajero().decidir(id, opcion, b.deps))).toBe('CORREO_FALLO');
      expect(await leer(b, id)).toEqual(antes); // sin decisión, aviso hecho
      expect(solicitudes(b)).toHaveLength(0);
      const { suscripcion } = await mensajero().decidir(id, opcion, b.deps);
      expect(suscripcion.aviso!.correo).toMatchObject({ estado: 'cancelado' });
      expect(b.resend.cancelados).toEqual(['re_1']);
    }
  });

  it('rechazo definitivo al cancelar el aviso (clave sin permiso, 401): la decisión sigue y el aviso queda sin cancelar', async () => {
    for (const estado of [401, 403, 422]) {
      for (const opcion of ['cancelar', 'mantener'] as const) {
        const b = preparar();
        const id = await conAviso(b);
        b.fallarCancelar(estado, 5);
        const { suscripcion, pasos } = await mensajero().decidir(id, opcion, b.deps);

        // El registro no miente: el aviso sigue aceptado por el proveedor, no cancelado, y lo dice.
        expect(b.resend.cancelados).toEqual([]);
        expect(suscripcion.estado).toBe(opcion === 'cancelar' ? 'solicitud_enviada' : 'mantenida');
        expect(suscripcion.aviso).toMatchObject({ sinCancelar: true, correo: { estado: 'hecho', idProveedor: 're_1' } });
        expect(suscripcion.decision).toMatchObject({ opcion });
        expect(() => Suscripcion.parse(suscripcion)).not.toThrow();
        expect(pasos[0]).toEqual({ paso: 'aviso', ok: false, texto: 'No pudimos retirar el aviso programado' });
        expect(solicitudes(b)).toHaveLength(opcion === 'cancelar' ? 1 : 0);
        if (opcion === 'cancelar') expect(pasos[1]).toEqual({ paso: 'solicitud', ok: true, texto: 'Solicitud enviada al buzón de prueba' });
        expect(await leer(b, id)).toEqual(suscripcion);

        // Repetir devuelve lo mismo sin tocar al proveedor; la opción contraria sigue excluida.
        const llamadas = b.resend.llamadas.length;
        const repetida = await mensajero().decidir(id, opcion, b.deps);
        expect(repetida.suscripcion).toEqual(suscripcion);
        expect(repetida.pasos).toEqual(pasos);
        expect(await codigo(mensajero().decidir(id, opcion === 'cancelar' ? 'mantener' : 'cancelar', b.deps))).toBe('DECISION_YA_TOMADA');
        expect(b.resend.llamadas).toHaveLength(llamadas);
      }
    }
  });

  it('aviso sin cancelar y la solicitud falla a medias: la opción queda congelada y el reintento termina sin volver a cancelar', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.fallarCancelar(401);
    b.resend.fallarProximo('application_error', 500);
    expect(await codigo(mensajero().decidir(id, 'cancelar', b.deps))).toBe('CORREO_FALLO');
    expect(await leer(b, id)).toMatchObject({
      estado: 'vigilando', aviso: { sinCancelar: true, correo: { estado: 'hecho' } }, decision: { opcion: 'cancelar', correo: { estado: 'pendiente' } },
    });
    expect(await codigo(mensajero().decidir(id, 'mantener', b.deps))).toBe('DECISION_YA_TOMADA');

    const { suscripcion, pasos } = await mensajero().decidir(id, 'cancelar', b.deps);
    expect(suscripcion).toMatchObject({ estado: 'solicitud_enviada', aviso: { sinCancelar: true, correo: { estado: 'hecho' } } });
    expect(pasos.map(p => [p.paso, p.ok])).toEqual([['aviso', false], ['solicitud', true]]);
    expect(solicitudes(b)).toHaveLength(1);
    expect(b.resend.cancelados).toEqual([]);
  });

  it('falla transitoria al cancelar (429, 408, 500): CORREO_FALLO, sin decisión ni marca, y el reintento cancela de verdad', async () => {
    for (const estado of [429, 408, 500]) {
      for (const opcion of ['cancelar', 'mantener'] as const) {
        const b = preparar();
        const id = await conAviso(b);
        const antes = await leer(b, id);
        b.fallarCancelar(estado);
        expect(await codigo(mensajero().decidir(id, opcion, b.deps))).toBe('CORREO_FALLO');
        expect(await leer(b, id)).toEqual(antes);
        expect(solicitudes(b)).toHaveLength(0);

        const { suscripcion, pasos } = await mensajero().decidir(id, opcion, b.deps);
        expect(suscripcion.estado).toBe(opcion === 'cancelar' ? 'solicitud_enviada' : 'mantenida');
        expect(suscripcion.aviso!.correo).toMatchObject({ estado: 'cancelado' });
        expect(suscripcion.aviso!.sinCancelar).toBeUndefined();
        expect(pasos[0]).toEqual({ paso: 'aviso', ok: true, texto: 'Aviso retirado' });
        expect(b.resend.cancelados).toEqual(['re_1']);
      }
    }
  });

  it('el aviso ya no existe en Resend (404 al cancelar): se deja como está y la decisión sigue', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.fallarCancelar(404);
    const { suscripcion } = await mensajero().decidir(id, 'mantener', b.deps);
    expect(suscripcion).toMatchObject({ estado: 'mantenida', aviso: { correo: { estado: 'hecho', idProveedor: 're_1' } } });
    expect(suscripcion.aviso!.sinCancelar).toBeUndefined(); // no hay nada programado: no hace falta avisar
  });

  it('exclusión: «Cancelar» muere tras enviar → «Mantener» responde DECISION_YA_TOMADA → repetir «Cancelar» termina sin segundo envío', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.fallarGuardar(c => c.estado === 'solicitud_enviada');
    await expect(mensajero().decidir(id, 'cancelar', b.deps)).rejects.toThrow('la función murió');
    expect(solicitudes(b)).toHaveLength(1);
    const aMedias = await leer(b, id);
    expect(aMedias).toMatchObject({
      estado: 'vigilando', aviso: { correo: { estado: 'cancelado' } },
      decision: { opcion: 'cancelar', correo: { estado: 'pendiente', idProveedor: null, en: new Date(T0).toISOString() } },
    });

    expect(await codigo(mensajero().decidir(id, 'mantener', b.deps))).toBe('DECISION_YA_TOMADA');
    expect(await leer(b, id)).toEqual(aMedias);

    b.avanzar(45);
    const { suscripcion } = await mensajero().decidir(id, 'cancelar', b.deps);
    expect(solicitudes(b)).toHaveLength(1); // Resend reconoció la clave: no salió otro correo
    expect(b.resend.llamadas.filter(l => l.clave === `cancelacion:${id}`)).toHaveLength(2);
    expect(suscripcion).toMatchObject({ estado: 'solicitud_enviada', decision: { correo: { estado: 'hecho', idProveedor: 're_2' } } });
    expect(b.resend.cancelados).toEqual(['re_1']); // el aviso se canceló una sola vez
  });

  it('doble «Cancelar» simultáneo: un solo envío y el mismo resultado', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.resend.alEnviar(() => new Promise(r => setTimeout(r, 40)));
    const m = mensajero();
    const [uno, dos] = await Promise.all([m.decidir(id, 'cancelar', b.deps), m.decidir(id, 'cancelar', b.deps)]);
    expect(b.resend.llamadas.filter(l => l.clave === `cancelacion:${id}`)).toHaveLength(1);
    expect(uno.suscripcion).toEqual(dos.suscripcion);
    expect(uno.suscripcion.estado).toBe('solicitud_enviada');
    expect(b.resend.cancelados).toEqual(['re_1']);
  });

  it('«Cancelar» y «Mantener» simultáneos: gana una y la otra recibe DECISION_YA_TOMADA', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.resend.alEnviar(() => new Promise(r => setTimeout(r, 40)));
    const m = mensajero();
    const r = await Promise.allSettled([m.decidir(id, 'cancelar', b.deps), m.decidir(id, 'mantener', b.deps)]);
    const perdedora = r.filter(x => x.status === 'rejected');
    expect(r.filter(x => x.status === 'fulfilled')).toHaveLength(1);
    expect(perdedora).toHaveLength(1);
    expect(perdedora[0]!.status === 'rejected' && perdedora[0]!.reason).toMatchObject({ codigo: 'DECISION_YA_TOMADA' });
    const final = await leer(b, id);
    expect(['solicitud_enviada', 'mantenida']).toContain(final.estado);
    expect(solicitudes(b)).toHaveLength(final.estado === 'solicitud_enviada' ? 1 : 0);
  });

  it('asegurarAviso y decidir a la vez: o sale el aviso y luego se cancela, o no sale; nunca queda vivo', async () => {
    for (const primero of ['aviso', 'decision'] as const) {
      for (const opcion of ['cancelar', 'mantener'] as const) {
        const b = preparar();
        const s = await b.vigilando({ segundosAviso: 60 });
        b.resend.alEnviar(() => new Promise(r => setTimeout(r, 30)));
        const m = mensajero();
        const tareas = primero === 'aviso'
          ? [m.asegurarAviso(s.id, b.deps), m.decidir(s.id, opcion, b.deps)]
          : [m.decidir(s.id, opcion, b.deps), m.asegurarAviso(s.id, b.deps)];
        await Promise.all(tareas);

        const final = await leer(b, s.id);
        expect(final.estado).toBe(opcion === 'cancelar' ? 'solicitud_enviada' : 'mantenida');
        expect(final.aviso!.correo!.estado).toBe('cancelado');
        // Todo aviso que llegó a Resend quedó cancelado allí.
        expect(b.resend.cancelados).toEqual(avisos(b).map(e => e.id));
        // Y después de decidir, asegurarAviso ya no envía nada.
        const llamadas = b.resend.llamadas.length;
        await m.asegurarAviso(s.id, b.deps);
        expect(b.resend.llamadas).toHaveLength(llamadas);
      }
    }
  });

  it('aviso programado en Resend sin id guardado (la función murió): al decidir se recupera el id y se cancela', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 3600 });
    b.fallarGuardar(c => c.aviso?.correo?.estado === 'hecho');
    await expect(mensajero().asegurarAviso(s.id, b.deps)).rejects.toThrow('la función murió');
    expect(avisos(b)).toHaveLength(1); // quedó programado en Resend
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'pendiente', idProveedor: null });

    const { suscripcion } = await mensajero().decidir(s.id, 'mantener', b.deps);
    expect(avisos(b)).toHaveLength(1); // la misma clave devolvió el mismo correo
    expect(b.resend.cancelados).toEqual(['re_1']);
    expect(suscripcion.aviso!.correo).toMatchObject({ estado: 'cancelado', idProveedor: 're_1' });
  });

  it('aviso pendiente sin ningún intento: pasa a cancelado sin llamar a Resend', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 60 });
    const { suscripcion } = await mensajero().decidir(s.id, 'mantener', b.deps);
    expect(b.resend.llamadas).toHaveLength(0);
    expect(b.resend.cancelados).toEqual([]);
    expect(suscripcion.aviso!.correo).toMatchObject({ estado: 'cancelado', idProveedor: null });
  });

  it('sin aviso (correo no permitido): se decide igual y la solicitud va sin copia', async () => {
    const b = preparar({ permitidos: [] });
    const s = await b.vigilando({ correoPermitido: false });
    const { suscripcion, pasos } = await mensajero({ permitidos: [] }).decidir(s.id, 'cancelar', b.deps);
    expect(suscripcion).toMatchObject({ estado: 'solicitud_enviada', aviso: { correo: null } });
    expect(pasos[0]).toEqual({ paso: 'aviso', ok: true, texto: 'Sin aviso por retirar' });
    expect(solicitudes(b)[0]!.mensaje).toMatchObject({ to: BUZON, replyTo: PERSONA_EJEMPLO.correo });
    expect(solicitudes(b)[0]!.mensaje.cc).toBeUndefined();
  });

  it('la solicitud no pasa los validadores: SOLICITUD_NO_VALIDA, la opción queda congelada y no se envía nada', async () => {
    const b = preparar();
    const id = await conAviso(b);
    const validar: ValidarSolicitud = () => [{ tipo: 'dato_contradictorio', detalle: 'El monto no coincide', fragmento: null, origen: 'codigo' }];
    expect(await codigo(mensajero({ validar }).decidir(id, 'cancelar', b.deps))).toBe('SOLICITUD_NO_VALIDA');
    expect(solicitudes(b)).toHaveLength(0);
    expect(await leer(b, id)).toMatchObject({ estado: 'vigilando', decision: { opcion: 'cancelar', correo: { estado: 'pendiente', en: null } } });
    expect(await codigo(mensajero().decidir(id, 'mantener', b.deps))).toBe('DECISION_YA_TOMADA');
    // Con validadores que pasan, repetir «Cancelar» termina.
    expect((await mensajero({ validar: () => [] }).decidir(id, 'cancelar', b.deps)).suscripcion.estado).toBe('solicitud_enviada');
  });

  it('el validador recibe la solicitud guardada, los datos y el día de México', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.avanzar(11 * HORA); // 2026-12-13T02:00Z: en México sigue siendo 12 de diciembre
    const recibido: unknown[] = [];
    const validar: ValidarSolicitud = (...a) => { recibido.push(a); return []; };
    const { suscripcion } = await mensajero({ validar }).decidir(id, 'cancelar', b.deps);
    expect(recibido).toEqual([[suscripcion.solicitud, suscripcion.datos, '2026-12-12']]);
  });

  it('rechazo definitivo del correo de solicitud: fallo, CORREO_FALLO, y el reintento sí envía (aunque pasen 23 h)', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.resend.fallarProximo('validation_error', 422);
    expect(await codigo(mensajero().decidir(id, 'cancelar', b.deps))).toBe('CORREO_FALLO');
    expect(await leer(b, id)).toMatchObject({ estado: 'vigilando', decision: { opcion: 'cancelar', correo: { estado: 'fallo', idProveedor: null } } });

    b.avanzar(25 * HORA);
    const { suscripcion } = await mensajero().decidir(id, 'cancelar', b.deps);
    expect(solicitudes(b)).toHaveLength(1);
    const reintento = new Date(T0 + 25 * HORA * 1000).toISOString();
    expect(suscripcion).toMatchObject({ estado: 'solicitud_enviada', decision: { correo: { estado: 'hecho', en: reintento } } });
  });

  it('resultado incierto del correo de solicitud: pasadas 23 h no se reenvía; dentro de la ventana se reintenta con la misma clave', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.resend.fallarProximo('application_error', 500);
    expect(await codigo(mensajero().decidir(id, 'cancelar', b.deps))).toBe('CORREO_FALLO');
    const intento = new Date(T0).toISOString();
    expect(await leer(b, id)).toMatchObject({ estado: 'vigilando', decision: { correo: { estado: 'pendiente', en: intento } } });

    b.avanzar(23 * HORA + 60);
    const { suscripcion, pasos } = await mensajero().decidir(id, 'cancelar', b.deps);
    expect(b.resend.llamadas.filter(l => l.clave === `cancelacion:${id}`)).toHaveLength(1); // no hubo reenvío
    expect(suscripcion).toMatchObject({ estado: 'solicitud_enviada', decision: { correo: { estado: 'hecho', idProveedor: null, en: intento } } });
    expect(pasos.at(-1)).toMatchObject({ paso: 'solicitud', ok: true });

    const c = preparar();
    const otro = await conAviso(c);
    c.resend.fallarProximo('application_error', 500);
    expect(await codigo(mensajero().decidir(otro, 'cancelar', c.deps))).toBe('CORREO_FALLO');
    c.avanzar(HORA);
    expect((await mensajero().decidir(otro, 'cancelar', c.deps)).suscripcion).toMatchObject({
      estado: 'solicitud_enviada', decision: { correo: { estado: 'hecho', en: new Date(T0).toISOString() } },
    });
    expect(solicitudes(c)).toHaveLength(1);
  });

  it('estados que no admiten decisión, registro inexistente y candado ocupado', async () => {
    const b = preparar();
    const { id } = await b.crear();
    expect(await codigo(mensajero().decidir(id, 'cancelar', b.deps))).toBe('ESTADO_INVALIDO');
    await b.repo.iniciarCorrida(id);
    expect(await codigo(mensajero().decidir(id, 'mantener', b.deps))).toBe('ESTADO_INVALIDO');
    expect(await codigo(mensajero().decidir('no-existe', 'mantener', b.deps))).toBe('SUSCRIPCION_NO_EXISTE');

    const s = await b.vigilando();
    await b.repo.tomarCandadoEnvio(s.id); // otra petición lo tiene y no lo suelta
    expect(await codigo(mensajero().decidir(s.id, 'mantener', b.deps))).toBe('ENVIO_EN_CURSO');
    expect(await leer(b, s.id)).toMatchObject({ estado: 'vigilando', decision: null });
  }, 10_000);

  it('desde toca_decidir también se decide', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.avanzar(120);
    expect((await leer(b, id)).estado).toBe('toca_decidir');
    expect((await mensajero().decidir(id, 'cancelar', b.deps)).suscripcion.estado).toBe('solicitud_enviada');
  });
});
