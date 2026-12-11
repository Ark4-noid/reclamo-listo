import { describe, expect, it } from 'vitest';
import { notaAvisoSinCancelar } from '@/components/suscripcion/textosSuscripcion';
import { Suscripcion } from '@/contracts';
import { PERSONA_EJEMPLO } from '@/fakes';
import { T0 } from './ayudas';
import { HORA, URL_BASE, avisos, leer, mensajero, preparar } from './bancoMensajero';

describe('asegurarAviso', () => {
  it('programa el aviso con el instante único, la clave fija y el contenido congelado', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 60 });
    await mensajero().asegurarAviso(s.id, b.deps);

    expect(b.resend.llamadas).toHaveLength(1);
    const { mensaje, clave } = b.resend.llamadas[0]!;
    expect(clave).toBe(`aviso-sus:${s.id}`);
    expect(mensaje).toMatchObject({ to: PERSONA_EJEMPLO.correo, subject: s.aviso!.asunto, scheduledAt: s.aviso!.instante });
    expect(mensaje.text).toContain(`${URL_BASE}/suscripcion/${s.id}`);
    expect(mensaje.text).toContain('Cine Demo');

    const despues = await leer(b, s.id);
    expect(despues.aviso!.correo).toEqual({ estado: 'hecho', clave: `aviso-sus:${s.id}`, idProveedor: 're_1', en: new Date(T0).toISOString() });
    expect(despues.aviso!.instante).toBe(s.aviso!.instante);
    expect(await b.repo.listarAvisosProgramados()).toEqual([s.id]);

    // Soltó el candado, y es idempotente: ya está hecho, no vuelve a llamar.
    const libre = await b.repo.tomarCandadoEnvio(s.id);
    expect(libre).toEqual(expect.any(String));
    await b.repo.soltarCandadoEnvio(s.id, libre!);
    await mensajero().asegurarAviso(s.id, b.deps);
    expect(b.resend.llamadas).toHaveLength(1);
  });

  it('cobro hoy o mañana: envío inmediato, sin scheduledAt y sin entrar al índice', async () => {
    const b = preparar();
    const s = await b.vigilando({ fechaCobroManual: '2026-12-13' }); // hoy es 12 de diciembre: el cobro es mañana
    expect(s.aviso).toMatchObject({ programado: false, adelantado: false });
    await mensajero().asegurarAviso(s.id, b.deps);
    expect(b.resend.llamadas[0]!.mensaje.scheduledAt).toBeUndefined();
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'hecho', idProveedor: 're_1' });
    expect(await b.repo.listarAvisosProgramados()).toEqual([]);
  });

  it('no depende del estado: con el registro ya en toca_decidir y el aviso pendiente, igual se envía', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 60 });
    b.avanzar(120);
    expect(await leer(b, s.id)).toMatchObject({ estado: 'toca_decidir', aviso: { correo: { estado: 'pendiente' } } });
    await mensajero().asegurarAviso(s.id, b.deps);
    expect(avisos(b)).toHaveLength(1);
    // Mismo contenido que si hubiera salido a tiempo: el scheduledAt es el instante guardado, ya pasado.
    expect(b.resend.llamadas[0]!.mensaje.scheduledAt).toBe(s.aviso!.instante);
    expect(await leer(b, s.id)).toMatchObject({ estado: 'toca_decidir', aviso: { correo: { estado: 'hecho' } } });
  });

  it('caída tras guardar el instante del intento y sin respuesta de Resend: el reintento usa la misma clave y el mismo contenido', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 60 });
    // La llamada se corta sin respuesta: resultado incierto, no se sabe si Resend la recibió.
    b.resend.alEnviar(async () => { throw new Error('conexión cortada'); });
    await mensajero().asegurarAviso(s.id, b.deps);
    b.resend.alEnviar(null);
    const primerIntento = new Date(T0).toISOString();
    expect((await leer(b, s.id)).aviso!.correo).toEqual({ estado: 'pendiente', clave: `aviso-sus:${s.id}`, idProveedor: null, en: primerIntento });

    b.avanzar(30);
    await mensajero().asegurarAviso(s.id, b.deps);
    expect(b.resend.llamadas).toHaveLength(2);
    expect(b.resend.llamadas[1]).toEqual(b.resend.llamadas[0]); // misma clave, mismo contenido
    expect(avisos(b)).toHaveLength(1);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'hecho', idProveedor: 're_1', en: primerIntento });
  });

  it('caída tras Resend y antes de guardar «hecho»: el reintento no duplica el correo', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 60 });
    b.fallarGuardar(c => c.aviso?.correo?.estado === 'hecho');
    await expect(mensajero().asegurarAviso(s.id, b.deps)).rejects.toThrow('la función murió');
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'pendiente', idProveedor: null });
    await mensajero().asegurarAviso(s.id, b.deps);
    expect(b.resend.llamadas).toHaveLength(2);
    expect(avisos(b)).toHaveLength(1);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'hecho', idProveedor: 're_1' });
  });

  it('pasadas 23 horas del primer intento: fallo, sin envío', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 60 });
    b.resend.fallarProximo('application_error', 500);
    await mensajero().asegurarAviso(s.id, b.deps);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'pendiente', en: new Date(T0).toISOString() });

    b.avanzar(23 * HORA + 60);
    await mensajero().asegurarAviso(s.id, b.deps);
    expect(b.resend.llamadas).toHaveLength(1); // no hubo segunda llamada
    expect(avisos(b)).toHaveLength(0);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'fallo', idProveedor: null });
    await mensajero().asegurarAviso(s.id, b.deps);
    expect(b.resend.llamadas).toHaveLength(1);
  });

  it('falla transitoria: queda pendiente y el siguiente intento lo envía; rechazo definitivo: fallo', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 60 });
    b.resend.fallarProximo('application_error', 503);
    await mensajero().asegurarAviso(s.id, b.deps);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'pendiente' });
    await mensajero().asegurarAviso(s.id, b.deps);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'hecho', idProveedor: 're_1' });

    const otro = await b.vigilando({ segundosAviso: 60 });
    b.resend.fallarProximo('validation_error', 422);
    await mensajero().asegurarAviso(otro.id, b.deps);
    expect((await leer(b, otro.id)).aviso!.correo).toMatchObject({ estado: 'fallo', idProveedor: null });
    await mensajero().asegurarAviso(otro.id, b.deps);
    expect(b.resend.llamadas.filter(l => l.clave === `aviso-sus:${otro.id}`)).toHaveLength(1);
  });

  it('dos asegurarAviso a la vez: una sola llamada al proveedor', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 60 });
    b.resend.alEnviar(() => new Promise(r => setTimeout(r, 30)));
    const m = mensajero();
    await Promise.all([m.asegurarAviso(s.id, b.deps), m.asegurarAviso(s.id, b.deps), m.asegurarAviso(s.id, b.deps)]);
    expect(b.resend.llamadas).toHaveLength(1);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'hecho' });
  });

  it('sin correo permitido (aviso.correo = null), sin registro o con decisión tomada: no hace nada', async () => {
    const b = preparar({ permitidos: [] });
    const s = await b.vigilando({ correoPermitido: false });
    await mensajero({ permitidos: [] }).asegurarAviso(s.id, b.deps);
    await mensajero().asegurarAviso('no-existe', b.deps);
    expect(b.resend.llamadas).toHaveLength(0);

    const c = preparar();
    const t = await c.vigilando({ segundosAviso: 60 });
    await mensajero().decidir(t.id, 'mantener', c.deps);
    await mensajero().asegurarAviso(t.id, c.deps);
    expect(c.resend.llamadas).toHaveLength(0);
    expect((await leer(c, t.id)).aviso!.correo).toMatchObject({ estado: 'cancelado' });
  });
});

describe('retirarAvisos', () => {
  it('cancela en Resend los avisos hechos con instante futuro del índice y los marca cancelado', async () => {
    const b = preparar();
    const m = mensajero();
    const futuro = await b.vigilando({ segundosAviso: 7200 });
    const otroFuturo = await b.vigilando({ segundosAviso: 7200 });
    const pasado = await b.vigilando({ segundosAviso: 60 });
    const decidido = await b.vigilando({ segundosAviso: 7200 });
    for (const s of [futuro, otroFuturo, pasado, decidido]) await m.asegurarAviso(s.id, b.deps);
    await m.decidir(decidido.id, 'mantener', b.deps); // ya cancelado por la decisión
    b.avanzar(120); // el aviso de `pasado` ya salió
    expect((await b.repo.listarAvisosProgramados()).sort()).toEqual([futuro.id, otroFuturo.id, pasado.id, decidido.id].sort());

    const antes = b.resend.cancelados.length;
    expect(await m.retirarAvisos(b.deps)).toEqual({ cancelados: 2, fallidos: [] });
    expect(b.resend.cancelados.slice(antes).sort()).toEqual(['re_1', 're_2']);
    expect((await leer(b, futuro.id)).aviso!.correo).toMatchObject({ estado: 'cancelado', idProveedor: 're_1' });
    expect((await leer(b, otroFuturo.id)).aviso!.correo).toMatchObject({ estado: 'cancelado' });
    expect((await leer(b, pasado.id)).aviso!.correo).toMatchObject({ estado: 'hecho' }); // ya salió: no se toca
    // El estado del registro no cambia: sigue vigilando, sin decisión.
    expect(await leer(b, futuro.id)).toMatchObject({ estado: 'vigilando', decision: null });

    // Repetirlo no cancela nada más.
    expect(await m.retirarAvisos(b.deps)).toEqual({ cancelados: 0, fallidos: [] });
  });

  it('si Resend falla o el registro está ocupado, el id queda en fallidos y los demás se retiran', async () => {
    const b = preparar();
    const m = mensajero();
    const uno = await b.vigilando({ segundosAviso: 7200 });
    const dos = await b.vigilando({ segundosAviso: 7200 });
    const tres = await b.vigilando({ segundosAviso: 7200 });
    for (const s of [uno, dos, tres]) await m.asegurarAviso(s.id, b.deps);
    b.fallarCancelar(503); // falla la primera cancelación
    await b.repo.tomarCandadoEnvio(tres.id); // otra petición está decidiendo sobre este

    expect(await m.retirarAvisos(b.deps)).toEqual({ cancelados: 1, fallidos: [uno.id, tres.id] });
    expect((await leer(b, uno.id)).aviso!.correo).toMatchObject({ estado: 'hecho' });
    expect((await leer(b, dos.id)).aviso!.correo).toMatchObject({ estado: 'cancelado' });

    b.avanzar(61); // venció el candado ajeno
    expect(await m.retirarAvisos(b.deps)).toEqual({ cancelados: 2, fallidos: [] });
  });

  it('si Resend rechaza la cancelación de forma definitiva (401), el id queda en fallidos y el registro no cambia', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 7200 });
    await mensajero().asegurarAviso(s.id, b.deps);
    const antes = await leer(b, s.id);
    b.fallarCancelar(401);
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 0, fallidos: [s.id] });
    expect(await leer(b, s.id)).toEqual(antes); // sigue `hecho`, sin marca: no hubo decisión
  });

  it('decidir con rechazo definitivo y después retirar con éxito: la marca sinCancelar se limpia y la advertencia desaparece', async () => {
    for (const opcion of ['cancelar', 'mantener'] as const) {
      const b = preparar();
      const s = await b.vigilando({ segundosAviso: 7200 });
      await mensajero().asegurarAviso(s.id, b.deps);
      b.fallarCancelar(401);
      const decidida = (await mensajero().decidir(s.id, opcion, b.deps)).suscripcion;
      expect(decidida.aviso).toMatchObject({ sinCancelar: true, correo: { estado: 'hecho' } });
      expect(notaAvisoSinCancelar(decidida.aviso)).not.toBeNull();

      // La clave ya tiene permiso: el retroceso cancela el aviso de verdad.
      expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 1, fallidos: [] });
      const final = await leer(b, s.id);
      expect(b.resend.cancelados).toEqual(['re_1']);
      expect(final.aviso!.correo).toMatchObject({ estado: 'cancelado', idProveedor: 're_1' });
      expect(final.aviso).not.toHaveProperty('sinCancelar');
      expect(notaAvisoSinCancelar(final.aviso)).toBeNull();
      // Lo demás no cambia: la decisión y el estado final siguen como estaban.
      expect(final).toMatchObject({ estado: decidida.estado, decision: decidida.decision });
      expect(() => Suscripcion.parse(final)).not.toThrow();

      // Repetir la decisión devuelve el registro ya limpio, con el paso del aviso en orden.
      const { suscripcion, pasos } = await mensajero().decidir(s.id, opcion, b.deps);
      expect(suscripcion).toEqual(final);
      expect(pasos[0]).toEqual({ paso: 'aviso', ok: true, texto: 'Aviso retirado' });
    }
  });

  it('decidir con rechazo definitivo y después el aviso ya no existe (404): la marca también se limpia', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 7200 });
    await mensajero().asegurarAviso(s.id, b.deps);
    b.fallarCancelar(401);
    await mensajero().decidir(s.id, 'mantener', b.deps);
    b.fallarCancelar(404);
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 0, fallidos: [] });
    const final = await leer(b, s.id);
    expect(final.aviso!.correo).toMatchObject({ estado: 'hecho' });
    expect(final.aviso).not.toHaveProperty('sinCancelar');
  });

  it('decidir con rechazo definitivo y el retroceso vuelve a ser rechazado: la marca sigue y el id queda en fallidos', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 7200 });
    await mensajero().asegurarAviso(s.id, b.deps);
    b.fallarCancelar(401, 2);
    await mensajero().decidir(s.id, 'cancelar', b.deps);
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 0, fallidos: [s.id] });
    expect((await leer(b, s.id)).aviso).toMatchObject({ sinCancelar: true, correo: { estado: 'hecho' } });
  });

  it('un registro vencido del índice se ignora', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 7200 });
    await mensajero().asegurarAviso(s.id, b.deps);
    await b.almacen.del(`sus:${s.id}`);
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 0, fallidos: [] });
  });
});
