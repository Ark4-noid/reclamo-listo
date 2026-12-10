import { describe, expect, it } from 'vitest';
import { Caso, ErrorReclamo } from '@/contracts';
import { crearMensajero, responderSeguimiento } from '@/services';
import { ErrorResend } from '@/services/correo';
import { BUZON, PERSONA, T0, crearBanco, type Banco } from './ayudas';

const aprobar = (o: { permitidos?: string[] } = {}) => crearMensajero({
  buzonDemo: BUZON, permitidos: o.permitidos ?? [PERSONA.correo], urlBase: 'https://reclamolisto.test', segundosSeguimiento: 60,
}).aprobarYEnviar;

/** Caso enviado, con el aviso programado para 60 s después. */
async function enviado(b: Banco, o: { permitidos?: string[] } = {}): Promise<string> {
  const { id } = await b.casoListo();
  await aprobar(o)(id, 1, b.deps);
  return id;
}

const codigo = async (p: Promise<unknown>): Promise<string> => {
  const e = await p.then(() => null, (x: unknown) => x);
  if (!(e instanceof ErrorReclamo)) throw new Error(`se esperaba un ErrorReclamo y llegó ${String(e)}`);
  return e.codigo;
};

describe('responderSeguimiento', () => {
  it('marcar resuelto cancela el aviso pendiente', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    b.avanzar(20);
    const caso = await responderSeguimiento(id, 'resuelto', b.deps);

    expect(b.resend.cancelados).toEqual(['re_2']); // el aviso, no la carta
    expect(caso).toMatchObject({
      estado: 'resuelto',
      seguimiento: {
        aviso: { estado: 'cancelado', idProveedor: 're_2', clave: `aviso:${id}` },
        respuesta: 'resuelto', respondidoEn: new Date(T0 + 20_000).toISOString(),
      },
    });
    expect(() => Caso.parse(caso)).not.toThrow();
    expect(await b.repo.leer(id)).toEqual(caso);
  });

  it('«no me han respondido» antes de la fecha: escala y cancela el aviso', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    const caso = await responderSeguimiento(id, 'sin_respuesta', b.deps);
    expect(caso).toMatchObject({ estado: 'escalado', seguimiento: { aviso: { estado: 'cancelado' }, respuesta: 'sin_respuesta' } });
    expect(caso.escalamiento).not.toBeNull();
    expect(b.resend.cancelados).toEqual(['re_2']);
  });

  it('la transición perezosa ocurre al llegar la fecha; si el aviso ya salió, no se cancela', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    b.avanzar(59);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'enviado' });
    b.avanzar(2);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'toca_seguimiento' });

    const caso = await responderSeguimiento(id, 'sin_respuesta', b.deps);
    expect(caso).toMatchObject({ estado: 'escalado', seguimiento: { aviso: { estado: 'hecho' }, respuesta: 'sin_respuesta' } });
    expect(b.resend.cancelados).toEqual([]);
  });

  it('responde desde enviado con la fecha ya pasada, sin lectura previa', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    b.avanzar(120);
    expect(await responderSeguimiento(id, 'resuelto', b.deps)).toMatchObject({ estado: 'resuelto' });
    expect(b.resend.cancelados).toEqual([]);
  });

  it('repetir la misma respuesta devuelve el caso tal cual; la contraria se rechaza', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    const primera = await responderSeguimiento(id, 'resuelto', b.deps);
    b.avanzar(30);
    expect(await responderSeguimiento(id, 'resuelto', b.deps)).toEqual(primera);
    expect(await codigo(responderSeguimiento(id, 'sin_respuesta', b.deps))).toBe('ESTADO_INVALIDO');
    expect(b.resend.cancelados).toEqual(['re_2']); // se canceló una sola vez
    expect(await b.repo.leer(id)).toEqual(primera);
  });

  it('dos respuestas simultáneas: iguales dan el mismo resultado; contrarias, gana una', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    const iguales = await Promise.all([responderSeguimiento(id, 'sin_respuesta', b.deps), responderSeguimiento(id, 'sin_respuesta', b.deps)]);
    expect(iguales.map(c => c.estado)).toEqual(['escalado', 'escalado']);

    const otro = await enviado(b);
    const contrarias = await Promise.allSettled([responderSeguimiento(otro, 'resuelto', b.deps), responderSeguimiento(otro, 'sin_respuesta', b.deps)]);
    expect(contrarias.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    const perdedora = contrarias.find(r => r.status === 'rejected');
    expect(perdedora?.status === 'rejected' && perdedora.reason).toMatchObject({ codigo: 'ESTADO_INVALIDO' });
  });

  it('sin aviso (correo de la persona no permitido) no hay nada que cancelar', async () => {
    const b = crearBanco({ permitidos: [] });
    const id = await enviado(b, { permitidos: [] });
    const caso = await responderSeguimiento(id, 'resuelto', b.deps);
    expect(caso).toMatchObject({ estado: 'resuelto', seguimiento: { aviso: null, respuesta: 'resuelto' } });
    expect(b.resend.cancelados).toEqual([]);
  });

  it('si la cancelación falla de forma transitoria, no se confirma la respuesta y la misma solicitud se puede repetir', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    const antes = await b.repo.leer(id);
    const cancelarReal = b.deps.correo.cancelar;
    const fallas: unknown[] = [
      new Error('fetch failed'),
      new ErrorResend('cancelar', { name: 'application_error', message: 'x', statusCode: 500 }),
      new ErrorResend('cancelar', { name: 'rate_limit_exceeded', message: 'x', statusCode: 429 }),
    ];
    for (const falla of fallas) {
      b.deps.correo.cancelar = async () => { throw falla; };
      expect(await codigo(responderSeguimiento(id, 'resuelto', b.deps))).toBe('CORREO_FALLO');
      expect(await b.repo.leer(id)).toEqual(antes); // sigue enviado, sin respuesta, con el aviso hecho
    }
    expect(antes).toMatchObject({ estado: 'enviado', seguimiento: { aviso: { estado: 'hecho' }, respuesta: 'pendiente' } });

    // La repetición vuelve a cancelar (el candado quedó libre) y ahora sí confirma.
    b.deps.correo.cancelar = cancelarReal;
    const caso = await responderSeguimiento(id, 'resuelto', b.deps);
    expect(caso).toMatchObject({ estado: 'resuelto', seguimiento: { aviso: { estado: 'cancelado' }, respuesta: 'resuelto' } });
    expect(b.resend.cancelados).toEqual(['re_2']);
  });

  it('si Resend rechaza la cancelación de forma definitiva, la respuesta se guarda y el aviso no figura como cancelado', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    b.deps.correo.cancelar = async () => {
      throw new ErrorResend('cancelar', { name: 'validation_error', message: 'ya salió', statusCode: 422 });
    };
    const caso = await responderSeguimiento(id, 'resuelto', b.deps);
    expect(caso).toMatchObject({ estado: 'resuelto', seguimiento: { aviso: { estado: 'hecho' }, respuesta: 'resuelto' } });
  });

  it('carrera de dos respuestas iguales: solo la primera se aplica y la duplicada devuelve el caso vigente, sin degradar el aviso', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    // La cancelación tarda: la segunda petición llega mientras la primera está a medias.
    const cancelarReal = b.deps.correo.cancelar;
    let cancelaciones = 0;
    b.deps.correo.cancelar = async idProveedor => {
      cancelaciones += 1;
      await new Promise(r => setTimeout(r, 150));
      b.avanzar(5); // el reloj avanza entre una y otra
      return cancelarReal(idProveedor);
    };
    const guardarReal = b.repo.guardar;
    let guardados = 0;
    b.repo.guardar = async (...a) => { guardados += 1; return guardarReal(...a); };

    const [uno, dos] = await Promise.all([responderSeguimiento(id, 'resuelto', b.deps), responderSeguimiento(id, 'resuelto', b.deps)]);
    b.repo.guardar = guardarReal;
    const vigente = await b.repo.leer(id);

    expect(cancelaciones).toBe(1);
    expect(guardados).toBe(1);
    expect(uno).toEqual(vigente);
    expect(dos).toEqual(vigente);
    expect(vigente).toMatchObject({ estado: 'resuelto', seguimiento: { aviso: { estado: 'cancelado' }, respuesta: 'resuelto' } });
    // Una tercera, tardía, tampoco cambia nada.
    b.avanzar(30);
    expect(await responderSeguimiento(id, 'resuelto', b.deps)).toEqual(vigente);
    expect(await b.repo.leer(id)).toEqual(vigente);
  });

  it('un aviso que falló al programarse queda como está', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    let n = 0;
    b.resend.alEnviar(async () => { n += 1; if (n === 2) b.resend.fallarProximo(); });
    await aprobar()(id, 1, b.deps);
    const caso = await responderSeguimiento(id, 'resuelto', b.deps);
    expect(caso).toMatchObject({ estado: 'resuelto', seguimiento: { aviso: { estado: 'fallo' } } });
    expect(b.resend.cancelados).toEqual([]);
  });

  it('ESTADO_INVALIDO antes del envío y CASO_NO_EXISTE si no existe', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    expect(await codigo(responderSeguimiento(id, 'resuelto', b.deps))).toBe('ESTADO_INVALIDO');
    expect(await codigo(responderSeguimiento(id, 'sin_respuesta', b.deps))).toBe('ESTADO_INVALIDO');
    expect(await codigo(responderSeguimiento('no-existe', 'resuelto', b.deps))).toBe('CASO_NO_EXISTE');
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', seguimiento: null });
  });
});
