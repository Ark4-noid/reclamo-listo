// La incertidumbre no se borra sin pruebas: combinaciones de caída, rechazo, antigüedad y candado vencido
// en las que un correo podría duplicarse o seguir vivo después de una decisión.
import { describe, expect, it } from 'vitest';
import { T0 } from './ayudas';
import { HORA, avisos, codigo, conAviso, leer, mensajero, preparar, solicitudes, type BancoMensajero } from './bancoMensajero';

const EN_T0 = new Date(T0).toISOString();

/** Aviso programado a `horas`, aceptado por Resend (re_1), pero la función murió antes de guardar «hecho». */
async function avisoAceptadoSinGuardar(b: BancoMensajero, horas: number): Promise<string> {
  const s = await b.vigilando({ segundosAviso: horas * HORA });
  b.fallarGuardar(c => c.aviso?.correo?.estado === 'hecho');
  await expect(mensajero().asegurarAviso(s.id, b.deps)).rejects.toThrow('la función murió');
  expect(avisos(b).map(e => e.id)).toEqual(['re_1']);
  expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'pendiente', idProveedor: null, en: EN_T0 });
  return s.id;
}

describe('solicitud: un reintento rechazado no borra un envío anterior incierto', () => {
  it.each([[429, 'rate_limit_exceeded'], [403, 'invalid_access'], [422, 'validation_error']] as const)(
    'aceptada sin guardar, reintento con %i, y 25 h después: sigue habiendo UNA sola solicitud',
    async (estado, nombre) => {
      const b = preparar();
      const id = await conAviso(b);
      b.fallarGuardar(c => c.estado === 'solicitud_enviada');
      await expect(mensajero().decidir(id, 'cancelar', b.deps)).rejects.toThrow('la función murió');
      expect(solicitudes(b)).toHaveLength(1);

      b.avanzar(60);
      b.resend.fallarProximo(nombre, estado);
      expect(await codigo(mensajero().decidir(id, 'cancelar', b.deps))).toBe('CORREO_FALLO');
      // Sigue pendiente, con el instante del intento que pudo ser aceptado.
      expect((await leer(b, id)).decision!.correo).toMatchObject({ estado: 'pendiente', en: EN_T0 });

      b.avanzar(25 * HORA);
      const { suscripcion } = await mensajero().decidir(id, 'cancelar', b.deps);
      expect(suscripcion).toMatchObject({ estado: 'solicitud_enviada', decision: { correo: { estado: 'hecho', en: EN_T0 } } });
      await mensajero().decidir(id, 'cancelar', b.deps);
      expect(solicitudes(b).map(e => e.id)).toEqual(['re_2']); // ni un segundo ni un tercer correo
      expect(b.resend.llamadas.filter(l => l.clave === `cancelacion:${id}`)).toHaveLength(2);
    },
  );

  it('un primer intento rechazado sí es fallo: nada pudo ser aceptado y el reintento abre una ventana nueva', async () => {
    const b = preparar();
    const id = await conAviso(b);
    b.resend.fallarProximo('validation_error', 422);
    expect(await codigo(mensajero().decidir(id, 'cancelar', b.deps))).toBe('CORREO_FALLO');
    expect((await leer(b, id)).decision!.correo).toMatchObject({ estado: 'fallo' });
    b.avanzar(25 * HORA);
    expect((await mensajero().decidir(id, 'cancelar', b.deps)).suscripcion.estado).toBe('solicitud_enviada');
    expect(solicitudes(b)).toHaveLength(1);
  });

  it('aviso: un reintento rechazado tampoco borra un intento anterior incierto', async () => {
    const b = preparar();
    const id = await avisoAceptadoSinGuardar(b, 72);
    b.resend.fallarProximo('validation_error', 422);
    await mensajero().asegurarAviso(id, b.deps);
    expect((await leer(b, id)).aviso!.correo).toMatchObject({ estado: 'pendiente', en: EN_T0 });
    // El siguiente intento, dentro de la ventana, lo reconcilia con el mismo correo.
    await mensajero().asegurarAviso(id, b.deps);
    expect((await leer(b, id)).aviso!.correo).toMatchObject({ estado: 'hecho', idProveedor: 're_1' });
    expect(avisos(b)).toHaveLength(1);
  });
});

// Un rechazo definitivo (401, 403, 422) ya no detiene la decisión: el aviso queda `sinCancelar` (ver decidir.test.ts).
describe('cancelar el aviso: una falla transitoria no cierra nada mientras el aviso siga programado', () => {
  it.each([429, 408, 500, 503])('Resend responde %i al cancelar: CORREO_FALLO, nada guardado y el aviso sigue vivo', async (estado) => {
    for (const opcion of ['mantener', 'cancelar'] as const) {
      const b = preparar();
      const id = await conAviso(b);
      const antes = await leer(b, id);
      b.fallarCancelar(estado);
      expect(await codigo(mensajero().decidir(id, opcion, b.deps))).toBe('CORREO_FALLO');
      expect(await leer(b, id)).toEqual(antes); // sin decisión
      expect(b.resend.cancelados).toEqual([]);
      expect(solicitudes(b)).toHaveLength(0);
      // Repetir la misma solicitud termina, ahora sí con el aviso cancelado.
      const { suscripcion } = await mensajero().decidir(id, opcion, b.deps);
      expect(suscripcion.aviso!.correo).toMatchObject({ estado: 'cancelado' });
      expect(b.resend.cancelados).toEqual(['re_1']);
    }
  });
});

describe('aviso futuro de resultado incierto: la antigüedad no prueba que no exista', () => {
  it('aceptado sin guardar y 25 h después: «Mantener» responde CORREO_FALLO y no cierra nada', async () => {
    const b = preparar();
    const id = await avisoAceptadoSinGuardar(b, 72);
    b.avanzar(25 * HORA);
    for (const opcion of ['mantener', 'cancelar'] as const) {
      expect(await codigo(mensajero().decidir(id, opcion, b.deps))).toBe('CORREO_FALLO');
    }
    expect(await leer(b, id)).toMatchObject({
      estado: 'vigilando', decision: null, aviso: { correo: { estado: 'pendiente', idProveedor: null, en: EN_T0 } },
    });
    expect(b.resend.llamadas).toHaveLength(1); // tampoco se reenvió: la clave ya no protege
    expect(solicitudes(b)).toHaveLength(0);
  });

  it('si antes corre asegurarAviso, no lo convierte en fallo: sigue incierto y la decisión sigue sin cerrarse', async () => {
    const b = preparar();
    const id = await avisoAceptadoSinGuardar(b, 72);
    b.avanzar(25 * HORA);
    await mensajero().asegurarAviso(id, b.deps);
    expect((await leer(b, id)).aviso!.correo).toMatchObject({ estado: 'pendiente', en: EN_T0 });
    expect(b.resend.llamadas).toHaveLength(1);
    expect(await codigo(mensajero().decidir(id, 'mantener', b.deps))).toBe('CORREO_FALLO');
    expect((await leer(b, id)).decision).toBeNull();

    // Cuando el instante pasa ya no queda nada que cancelar: se puede decidir.
    b.avanzar(48 * HORA);
    const { suscripcion } = await mensajero().decidir(id, 'mantener', b.deps);
    expect(suscripcion.estado).toBe('mantenida');
    expect(b.resend.llamadas).toHaveLength(1);
  });

  it('dentro de la ventana el id recuperado se guarda aunque la cancelación falle, y sirve 25 h después', async () => {
    const b = preparar();
    const id = await avisoAceptadoSinGuardar(b, 72);
    b.fallarCancelar(503);
    expect(await codigo(mensajero().decidir(id, 'mantener', b.deps))).toBe('CORREO_FALLO');
    expect(await leer(b, id)).toMatchObject({ decision: null, aviso: { correo: { estado: 'hecho', idProveedor: 're_1', en: EN_T0 } } });
    expect(avisos(b)).toHaveLength(1);

    b.avanzar(25 * HORA);
    const { suscripcion } = await mensajero().decidir(id, 'mantener', b.deps);
    expect(suscripcion).toMatchObject({ estado: 'mantenida', aviso: { correo: { estado: 'cancelado', idProveedor: 're_1' } } });
    expect(b.resend.cancelados).toEqual(['re_1']);
  });
});

describe('índice de avisos programados: sin huecos', () => {
  it('si el índice falla no se envía nada; el reintento indexa, programa y el retroceso lo retira', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 2 * HORA });
    b.fallarIndice();
    await expect(mensajero().asegurarAviso(s.id, b.deps)).rejects.toThrow('Redis no respondió al indexar');
    expect(b.resend.llamadas).toHaveLength(0);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'pendiente', en: null });

    await mensajero().asegurarAviso(s.id, b.deps);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'hecho', idProveedor: 're_1' });
    expect(await b.repo.listarAvisosProgramados()).toEqual([s.id]);
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 1, fallidos: [] });
    expect(b.resend.cancelados).toEqual(['re_1']);
  });

  it('la entrada del índice existe antes de que el correo pueda existir, aunque la función muera después', async () => {
    const b = preparar();
    const id = await avisoAceptadoSinGuardar(b, 2);
    expect(await b.repo.listarAvisosProgramados()).toEqual([id]);
    // El retroceso reconcilia el envío incierto con la misma clave y lo cancela.
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 1, fallidos: [] });
    expect(b.resend.cancelados).toEqual(['re_1']);
    expect((await leer(b, id)).aviso!.correo).toMatchObject({ estado: 'cancelado', idProveedor: 're_1' });
  });

  it('el retroceso no informa éxito con un aviso futuro que no puede reconciliar', async () => {
    const b = preparar();
    const id = await avisoAceptadoSinGuardar(b, 72);
    b.avanzar(25 * HORA);
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 0, fallidos: [id] });
  });

  it('un aviso hecho que falta en el índice se repara al repetir asegurarAviso', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 2 * HORA });
    await mensajero().asegurarAviso(s.id, b.deps);
    await b.almacen.del('sus:avisos:1'); // la entrada se perdió
    expect(await b.repo.listarAvisosProgramados()).toEqual([]);
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 0, fallidos: [] });

    await mensajero().asegurarAviso(s.id, b.deps);
    expect(b.resend.llamadas).toHaveLength(1); // no reenvía: solo repara
    expect(await b.repo.listarAvisosProgramados()).toEqual([s.id]);
    expect(await mensajero().retirarAvisos(b.deps)).toEqual({ cancelados: 1, fallidos: [] });
  });
});

describe('candado de envío vencido con un envío en vuelo', () => {
  it('aviso inmediato en vuelo y candado vencido: «Mantener» no se confirma hasta que el envío termina', async () => {
    const b = preparar();
    const s = await b.vigilando({ fechaCobroManual: '2026-12-13' }); // cobro mañana: aviso inmediato
    const m = mensajero();
    const envio = b.retenerEnvio();
    const asegurar = m.asegurarAviso(s.id, b.deps);
    await envio.enVuelo;
    b.avanzar(61); // el candado de 60 s venció; la llamada a Resend sigue en vuelo

    expect(await codigo(m.decidir(s.id, 'mantener', b.deps))).toBe('ENVIO_EN_CURSO');
    expect(await leer(b, s.id)).toMatchObject({ estado: 'toca_decidir', decision: null });

    envio.soltar();
    await asegurar;
    expect(avisos(b)).toHaveLength(1); // el aviso salió ANTES de cualquier decisión
    const { suscripcion } = await m.decidir(s.id, 'mantener', b.deps);
    expect(suscripcion.estado).toBe('mantenida');
    expect((await leer(b, s.id)).aviso!.correo!.estado).not.toBe('pendiente');
  });

  it('quien perdió el candado no escribe: el registro queda como lo dejó el nuevo dueño', async () => {
    const b = preparar();
    const s = await b.vigilando({ segundosAviso: 2 * HORA });
    const m = mensajero();
    const envio = b.retenerEnvio();
    const asegurar = m.asegurarAviso(s.id, b.deps);
    await envio.enVuelo;
    b.avanzar(61);
    const otro = await b.repo.tomarCandadoEnvio(s.id); // otra petición tomó el candado vencido
    expect(otro).toEqual(expect.any(String));
    const antes = await leer(b, s.id);

    envio.soltar();
    await asegurar; // Resend aceptó, pero esta petición ya no es dueña del candado
    expect(await leer(b, s.id)).toEqual(antes); // no pisó nada: sigue pendiente con su intento
    expect(antes.aviso!.correo).toMatchObject({ estado: 'pendiente', en: EN_T0 });
    await b.repo.soltarCandadoEnvio(s.id, otro!);

    // El envío incierto se reconcilia después con la misma clave, y la decisión lo cancela.
    const { suscripcion } = await m.decidir(s.id, 'mantener', b.deps);
    expect(suscripcion.aviso!.correo).toMatchObject({ estado: 'cancelado', idProveedor: 're_1' });
    expect(b.resend.cancelados).toEqual(['re_1']);
    expect(avisos(b)).toHaveLength(1);
  });

  it('una marca de envío en vuelo huérfana (la función murió) vence sola a los 330 s', async () => {
    const b = preparar();
    const s = await b.vigilando({ fechaCobroManual: '2026-12-13' });
    await b.almacen.set(`sus:${s.id}:envio:vuelo`, 'marca-huerfana', { px: 330_000 });
    expect(await codigo(mensajero().decidir(s.id, 'mantener', b.deps))).toBe('ENVIO_EN_CURSO');
    await mensajero().asegurarAviso(s.id, b.deps);
    expect(b.resend.llamadas).toHaveLength(0);
    b.avanzar(331);
    expect((await mensajero().decidir(s.id, 'mantener', b.deps)).suscripcion.estado).toBe('mantenida');
  });
});
