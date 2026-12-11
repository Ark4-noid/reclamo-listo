import { describe, expect, it } from 'vitest';
import { ErrorReclamo, type CargaAccion, type OpcionAccion } from '@/contracts';
import { verificarAccion } from '@/lib/accion';
import { confirmarAccion, type ResultadoConfirmar } from '@/services/acciones/confirmar';
import { RESERVA_ABANDONADA_MS } from '@/services/acciones/registro';
import { ID_CASO, SECRETO, crearBancoAcciones, jtiNuevo, leerSus, solicitudesSus, type BancoAcciones } from './banco';

const carga = (b: BancoAcciones, t: 'caso' | 'suscripcion', id: string, a: OpcionAccion, jti?: string): CargaAccion =>
  verificarAccion(b.token(t, id, a, { jti }), SECRETO, b.ahora());

const codigo = async (p: Promise<unknown>) => {
  const e = await p.then(() => null, (x: unknown) => x);
  if (!(e instanceof ErrorReclamo)) throw new Error(`se esperaba ErrorReclamo y llegó ${String(e)}`);
  return e.codigo;
};

describe('confirmarAccion — reclamo (R1)', () => {
  it('EV-52: «Sí, se resolvió» deja el caso en resuelto y escribe `hecho` con el destino', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    const r = await confirmarAccion(c, undefined, b.deps);
    expect(r).toEqual({ resultado: 'hecho', opcion: 'resuelto', destino: `/caso/${ID_CASO}` });
    expect(b.casos.get(ID_CASO)).toMatchObject({ estado: 'resuelto', seguimiento: { respuesta: 'resuelto' } });
    expect(await b.deps.registro.leer(c.jti)).toEqual({ estado: 'hecho', opcion: 'resuelto', destino: `/caso/${ID_CASO}` });
  });

  it('la opción contraria dentro del par se acepta: «No me han respondido» escala', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const r = await confirmarAccion(carga(b, 'caso', ID_CASO, 'resuelto'), 'sin_respuesta', b.deps);
    expect(r).toMatchObject({ resultado: 'hecho', opcion: 'sin_respuesta' });
    expect(b.casos.get(ID_CASO)!.estado).toBe('escalado');
  });

  it('EV-57: una opción fuera del par se rechaza y no toca nada', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    expect(await codigo(confirmarAccion(carga(b, 'caso', ID_CASO, 'resuelto'), 'cancelar', b.deps))).toBe('DATOS_INVALIDOS');
    expect(b.escrituras).toEqual({ casos: 0, acciones: 0 });
  });

  it('EV-53: confirmar dos veces el mismo token: un solo cambio de estado y el mismo destino', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    const primero = await confirmarAccion(c, undefined, b.deps);
    const escrituras = b.escrituras.casos;
    const segundo = await confirmarAccion(c, undefined, b.deps);
    expect(segundo).toEqual(primero);
    expect(b.escrituras.casos).toBe(escrituras);
  });

  it('EV-104: dos pestañas con el mismo token a la vez: una ejecuta, la otra 202; al reintentar, 200 y el mismo destino', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    const [x, y] = await Promise.all([confirmarAccion(c, undefined, b.deps), confirmarAccion(c, undefined, b.deps)]);
    const resultados = [x, y].map(r => r.resultado).sort();
    expect(resultados).toEqual(['en_curso', 'hecho']);
    const reintento = await confirmarAccion(c, undefined, b.deps);
    expect(reintento).toEqual({ resultado: 'hecho', opcion: 'resuelto', destino: `/caso/${ID_CASO}` });
    expect(b.casos.get(ID_CASO)!.estado).toBe('resuelto');
  });

  it('dos pestañas con el mismo token y opciones distintas: una ejecuta, la otra 409', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    const [x, y] = await Promise.all([confirmarAccion(c, 'resuelto', b.deps), confirmarAccion(c, 'sin_respuesta', b.deps)]);
    expect([x.resultado, y.resultado].sort()).toEqual(['hecho', 'ya_decidido']);
    expect(b.casos.get(ID_CASO)!.estado).toBe('resuelto');
  });

  it('los dos botones del correo, uno tras otro: el segundo recibe 409 YA_DECIDIDO con la decisión', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    await confirmarAccion(carga(b, 'caso', ID_CASO, 'resuelto'), undefined, b.deps);
    const r = await confirmarAccion(carga(b, 'caso', ID_CASO, 'sin_respuesta'), undefined, b.deps);
    expect(r).toEqual({ resultado: 'ya_decidido', decision: 'resuelto', destino: `/caso/${ID_CASO}` });
    expect(b.casos.get(ID_CASO)!.estado).toBe('resuelto');
  });

  it('EV-100: el proceso muere después del SET NX y antes del dominio: 202 dentro de 30 s; 31 s después ejecuta', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    // La reserva que dejó el proceso muerto.
    expect(await b.deps.registro.reservar(c.jti, { estado: 'pendiente', opcion: 'resuelto', desde: b.ahora().getTime() }, c.exp * 1000)).toBe(true);
    b.avanzar(10);
    expect(await confirmarAccion(c, undefined, b.deps)).toMatchObject({ resultado: 'en_curso' });
    expect(b.casos.get(ID_CASO)!.estado).toBe('enviado'); // nunca éxito sin efecto
    b.avanzar(21);
    expect(await confirmarAccion(c, undefined, b.deps)).toMatchObject({ resultado: 'hecho' });
    expect(b.casos.get(ID_CASO)!.estado).toBe('resuelto');
  });

  it('revisión #74 (3): una reserva abandonada con OTRA opción es 409 y el registro se conserva', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    const vieja = { estado: 'pendiente' as const, opcion: 'resuelto' as const, desde: b.ahora().getTime() };
    await b.deps.registro.reservar(c.jti, vieja, c.exp * 1000);
    b.avanzar(31);
    expect(await confirmarAccion(c, 'sin_respuesta', b.deps)).toEqual({ resultado: 'ya_decidido', decision: 'resuelto', destino: `/caso/${ID_CASO}` });
    expect(b.casos.get(ID_CASO)!.estado).toBe('enviado');
    expect(await b.deps.registro.leer(c.jti)).toEqual(vieja);
    // Con la MISMA opción sí se retoma.
    expect(await confirmarAccion(c, 'resuelto', b.deps)).toMatchObject({ resultado: 'hecho' });
    expect(b.casos.get(ID_CASO)!.estado).toBe('resuelto');
  });

  it('revisión #74 (5): decisión a medias con el candado del dominio ocupado: 202 EN_CURSO, sin `hecho` ni repetir el efecto', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    const vista = (await b.deps.dominio.leer('caso', ID_CASO))!;
    let llamadas = 0;
    const deps = {
      ...b.deps,
      dominio: {
        leer: async () => ({ ...vista, decision: { opcion: 'resuelto' as const, completa: false } }),
        ejecutar: async () => { llamadas += 1; throw new ErrorReclamo('ENVIO_EN_CURSO'); },
      },
    };
    expect(await confirmarAccion(c, undefined, deps)).toEqual({ resultado: 'en_curso', destino: `/caso/${ID_CASO}` });
    expect(llamadas).toBe(1);
    expect(await b.deps.registro.leer(c.jti)).toBeNull();
  });

  it('una reserva abandonada la toma una sola petición', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    const vieja = { estado: 'pendiente' as const, opcion: 'resuelto' as const, desde: b.ahora().getTime() };
    await b.deps.registro.reservar(c.jti, vieja, c.exp * 1000);
    b.avanzar(RESERVA_ABANDONADA_MS / 1000 + 1);
    const nueva = { ...vieja, desde: b.ahora().getTime() };
    const tomas = await Promise.all([1, 2, 3].map(() => b.deps.registro.tomarAbandonada(c.jti, vieja, nueva, c.exp * 1000)));
    expect(tomas.filter(Boolean)).toHaveLength(1);
  });

  it('EV-101: el proceso muere después del efecto y antes de `hecho`: el siguiente POST reconcilia sin repetir el efecto', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    await b.deps.registro.reservar(c.jti, { estado: 'pendiente', opcion: 'resuelto', desde: b.ahora().getTime() }, c.exp * 1000);
    await b.contenedor.responderSeguimiento(ID_CASO, 'resuelto', b.contenedor.servicios); // el efecto ocurrió
    const escrituras = b.escrituras.casos;
    b.avanzar(1);
    expect(await confirmarAccion(c, undefined, b.deps)).toEqual({ resultado: 'hecho', opcion: 'resuelto', destino: `/caso/${ID_CASO}` });
    expect(b.escrituras.casos).toBe(escrituras);
    expect(await b.deps.registro.leer(c.jti)).toMatchObject({ estado: 'hecho' });
  });

  it('el dominio falla: el registro queda `pendiente` (no se borra) y el error sube', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso({ estado: 'listo_para_aprobar', seguimiento: null });
    const c = carga(b, 'caso', ID_CASO, 'resuelto');
    expect(await codigo(confirmarAccion(c, undefined, b.deps))).toBe('ESTADO_INVALIDO');
    expect(await b.deps.registro.leer(c.jti)).toMatchObject({ estado: 'pendiente', opcion: 'resuelto' });
  });

  it('registro inexistente (R8): CASO_NO_EXISTE y nada escrito', async () => {
    const b = crearBancoAcciones();
    expect(await codigo(confirmarAccion(carga(b, 'caso', 'caso_que_vencio_0000001', 'resuelto'), undefined, b.deps))).toBe('CASO_NO_EXISTE');
    expect(b.escrituras.acciones).toBe(0);
  });
});

describe('confirmarAccion — suscripción (R1)', () => {
  it('«Cancelar» envía UN correo de cancelación; repetir no envía otro', async () => {
    const b = crearBancoAcciones();
    const id = await b.suscripcion();
    const c = carga(b, 'suscripcion', id, 'cancelar');
    expect(await confirmarAccion(c, undefined, b.deps)).toEqual({ resultado: 'hecho', opcion: 'cancelar', destino: `/suscripcion/${id}` });
    expect(await confirmarAccion(c, undefined, b.deps)).toMatchObject({ resultado: 'hecho' });
    expect(solicitudesSus(b)).toHaveLength(1);
    expect((await leerSus(b, id)).estado).toBe('solicitud_enviada');
  });

  it('EV-54: confirmar «Cancelar» y después «Mantener» de otro token: 409 con la decisión; un solo correo', async () => {
    const b = crearBancoAcciones();
    const id = await b.suscripcion();
    await confirmarAccion(carga(b, 'suscripcion', id, 'cancelar'), undefined, b.deps);
    expect(await confirmarAccion(carga(b, 'suscripcion', id, 'mantener'), undefined, b.deps))
      .toEqual({ resultado: 'ya_decidido', decision: 'cancelar', destino: `/suscripcion/${id}` });
    expect(solicitudesSus(b)).toHaveLength(1);
  });

  it('EV-102: cancelación congelada con el correo sin enviar: «cancelar» lo envía una sola vez; «mantener», 409', async () => {
    const b = crearBancoAcciones();
    const id = await b.suscripcion();
    b.sus.resend.fallarProximo('application_error', 500);
    await expect(b.contenedor.suscripciones!.decidir(id, 'cancelar', b.sus.deps)).rejects.toThrow();
    expect((await leerSus(b, id)).decision).toMatchObject({ opcion: 'cancelar', correo: { estado: 'pendiente' } });

    expect(await confirmarAccion(carga(b, 'suscripcion', id, 'mantener'), undefined, b.deps))
      .toMatchObject({ resultado: 'ya_decidido', decision: 'cancelar' });
    const c = carga(b, 'suscripcion', id, 'cancelar');
    expect(await confirmarAccion(c, undefined, b.deps)).toMatchObject({ resultado: 'hecho' });
    expect(await confirmarAccion(c, undefined, b.deps)).toMatchObject({ resultado: 'hecho' });
    expect(solicitudesSus(b)).toHaveLength(1);
    expect((await leerSus(b, id)).estado).toBe('solicitud_enviada');
  });

  it('EV-103: dos tokens distintos, «cancelar» y «mantener», a la vez: gana uno, el otro recibe 409', async () => {
    const b = crearBancoAcciones();
    const id = await b.suscripcion();
    const [x, y] = await Promise.all([
      confirmarAccion(carga(b, 'suscripcion', id, 'cancelar'), undefined, b.deps),
      confirmarAccion(carga(b, 'suscripcion', id, 'mantener'), undefined, b.deps),
    ]);
    const todos: ResultadoConfirmar[] = [x, y];
    expect(todos.map(r => r.resultado).sort()).toEqual(['hecho', 'ya_decidido']);
    const ganador = todos.find(r => r.resultado === 'hecho')!;
    const s = await leerSus(b, id);
    expect(s.decision?.opcion).toBe(ganador.resultado === 'hecho' ? ganador.opcion : null);
    expect(solicitudesSus(b).length).toBe(s.decision?.opcion === 'cancelar' ? 1 : 0);
  });

  it('EV-57: un token de reclamo no decide una suscripción (el tipo manda)', async () => {
    const b = crearBancoAcciones();
    const id = await b.suscripcion();
    // Mismo id en un token de tipo `caso`: busca un caso con ese id, que no existe.
    expect(await codigo(confirmarAccion(carga(b, 'caso', id, 'resuelto'), undefined, b.deps))).toBe('CASO_NO_EXISTE');
    expect(await codigo(confirmarAccion(carga(b, 'caso', id, 'resuelto'), 'cancelar', b.deps))).toBe('DATOS_INVALIDOS');
    expect((await leerSus(b, id)).decision).toBeNull();
  });

  it('los jti de prueba son válidos para el contrato', () => {
    expect(jtiNuevo()).toMatch(/^[A-Za-z0-9_-]{21}[AQgw]$/);
  });
});
