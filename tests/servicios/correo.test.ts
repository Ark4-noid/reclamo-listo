import { describe, expect, it } from 'vitest';
import { ErrorReclamo } from '@/contracts';
import { leerEnv } from '@/lib/env';
import { ErrorResend, crearCorreoResend } from '@/services';
import { BUZON, PERSONA, crearResendSimulado } from './ayudas';

function preparar(permitidos: string[] = [PERSONA.correo]) {
  const resend = crearResendSimulado();
  const correo = crearCorreoResend({ modo: 'demo', remitente: 'Reclamo Listo <onboarding@resend.dev>', buzonDemo: BUZON, permitidos, cliente: resend });
  return { resend, correo };
}

const base = { para: BUZON, asunto: 'Reclamo', texto: 'Hola', claveIdempotencia: 'correo:x:v1' };

describe('correo con Resend', () => {
  it('envía con remitente, copia, respuesta, adjuntos y clave de idempotencia', async () => {
    const { resend, correo } = preparar();
    const pdf = new Uint8Array([37, 80, 68, 70]);
    const { id } = await correo.enviar({
      ...base, cc: PERSONA.correo, responderA: PERSONA.correo, html: '<p>Hola</p>',
      adjuntos: [{ nombre: 'reclamo.pdf', mime: 'application/pdf', bytes: pdf }],
    });
    expect(id).toBe('re_1');
    expect(resend.llamadas).toHaveLength(1);
    expect(resend.llamadas[0]).toMatchObject({
      clave: 'correo:x:v1',
      mensaje: {
        from: 'Reclamo Listo <onboarding@resend.dev>', to: BUZON, cc: PERSONA.correo, replyTo: PERSONA.correo,
        subject: 'Reclamo', text: 'Hola', html: '<p>Hola</p>',
        attachments: [{ filename: 'reclamo.pdf', contentType: 'application/pdf', content: Buffer.from(pdf) }],
      },
    });
    expect(resend.llamadas[0]?.mensaje).not.toHaveProperty('scheduledAt');
  });

  it('programa un correo y lo cancela', async () => {
    const { resend, correo } = preparar();
    const cuando = new Date('2026-12-18T15:00:00.000Z');
    const { id } = await correo.enviar({ ...base, para: PERSONA.correo, programarPara: cuando, claveIdempotencia: 'aviso:x' });
    expect(resend.llamadas[0]?.mensaje.scheduledAt).toBe('2026-12-18T15:00:00.000Z');
    expect(resend.llamadas[0]?.mensaje).not.toHaveProperty('attachments');
    await correo.cancelar(id);
    expect(resend.cancelados).toEqual([id]);
    await expect(correo.cancelar('re_no_existe')).rejects.toBeInstanceOf(ErrorResend);
  });

  it('un destinatario fuera de la lista lanza DESTINO_NO_PERMITIDO y no llama a Resend', async () => {
    const { resend, correo } = preparar();
    const casos = [
      { ...base, para: 'atencion@coppel.com' },                       // el canal real de la tienda nunca es destino
      { ...base, cc: 'otra@example.com' },
      { ...base, para: PERSONA.correo, cc: 'atencion@coppel.com' },
      { ...base, para: `${BUZON}.mx` },
      { ...base, para: `${BUZON}, atencion@coppel.com` },             // dos direcciones en un campo
      { ...base, para: '' },
    ];
    for (const msg of casos) {
      const error = await correo.enviar(msg).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ErrorReclamo);
      expect((error as ErrorReclamo).codigo).toBe('DESTINO_NO_PERMITIDO');
    }
    expect(resend.llamadas).toHaveLength(0);
  });

  it('con la lista de permitidos vacía solo se puede escribir al buzón de demostración', async () => {
    const { resend, correo } = preparar([]);
    await expect(correo.enviar({ ...base, cc: PERSONA.correo })).rejects.toMatchObject({ codigo: 'DESTINO_NO_PERMITIDO' });
    await expect(correo.enviar({ ...base, para: PERSONA.correo })).rejects.toMatchObject({ codigo: 'DESTINO_NO_PERMITIDO' });
    await correo.enviar({ ...base, para: ` ${BUZON.toUpperCase()} ` }); // sin distinguir mayúsculas ni espacios
    expect(resend.llamadas.map(l => l.mensaje.to)).toEqual([BUZON]);
  });

  it('responderA no es un destinatario: puede ser cualquier correo', async () => {
    const { resend, correo } = preparar([]);
    await correo.enviar({ ...base, responderA: 'persona-no-listada@example.com' });
    expect(resend.llamadas[0]?.mensaje).toMatchObject({ to: BUZON, replyTo: 'persona-no-listada@example.com' });
    expect(resend.llamadas[0]?.mensaje).not.toHaveProperty('cc');
  });

  it('un error de Resend se lanza sin direcciones ni contenido', async () => {
    const { resend, correo } = preparar();
    resend.fallarProximo('validation_error', 403);
    const error = await correo.enviar(base).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorResend);
    expect(error).toMatchObject({ tipo: 'validation_error', estado: 403 });
    expect((error as Error).message).not.toContain('@');
    // La misma clave se puede reintentar.
    expect(await correo.enviar(base)).toEqual({ id: 're_1' });
    expect(await correo.enviar(base)).toEqual({ id: 're_1' });
    expect(resend.enviados).toHaveLength(1);
  });

  it('EMAIL_MODE distinto de demo no arranca', () => {
    const resend = crearResendSimulado();
    for (const modo of ['real', 'produccion', '']) {
      expect(() => crearCorreoResend({ modo, remitente: 'x', buzonDemo: BUZON, permitidos: [], cliente: resend })).toThrow(/EMAIL_MODE/);
    }
    const entorno = {
      ANTHROPIC_API_KEY: 'x', ELEVENLABS_API_KEY: 'x', RESEND_API_KEY: 'x', KV_REST_API_URL: 'https://x.test', KV_REST_API_TOKEN: 'x',
      EMAIL_FROM: 'onboarding@resend.dev', DEMO_INBOX: BUZON, NEXT_PUBLIC_BASE_URL: 'https://reclamolisto.test',
    };
    expect(() => leerEnv({ ...entorno, EMAIL_MODE: 'real' })).toThrow(/EMAIL_MODE/);
    expect(() => leerEnv({ ...entorno })).toThrow(/EMAIL_MODE/);
    expect(leerEnv({ ...entorno, EMAIL_MODE: 'demo' })).toMatchObject({ EMAIL_MODE: 'demo' });
  });
});
