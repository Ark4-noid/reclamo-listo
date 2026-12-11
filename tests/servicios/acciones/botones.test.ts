import { afterEach, describe, expect, it } from 'vitest';
import { casoEjemploEnviado, suscripcionEjemplo } from '@/fakes';
import { inspeccionarAccion } from '@/lib/accion';
import { reiniciarEnv } from '@/lib/env';
import { cuerpoAviso } from '@/services';
import {
  VIDA_CASO_MS, botonesAccion, botonesSeguimiento, botonesSuscripcion, conBotonesSeguimiento,
  htmlAvisoSuscripcion, insertarBotones,
  vencimientoSeguimiento, vencimientoSuscripcion,
} from '@/services/acciones/botones';
import { VENCE_CASO_S } from '@/services/repositorioRedis';
import { cuerpoAvisoSuscripcion } from '@/services/suscripciones';
import { SECRETO } from './banco';

const URL_BASE = 'https://reclamo-listo-omega.vercel.app';
const EXP = Math.floor(Date.now() / 1000) + 10 * 86_400;
const ID_LARGO = 'abcdefghijklmnopqrstuvwxyz0123456789ABCD'; // 40 caracteres: más largo que un id real (21)
const previo = { ...process.env };
afterEach(() => {
  process.env = { ...previo };
  reiniciarEnv();
});

const caso = casoEjemploEnviado();
const sus = { ...suscripcionEjemplo(), id: 'sus_ejemplo_mx_00000001' };

/** Todas las URL de un texto. */
const urls = (t: string) => [...t.matchAll(/https?:\/\/[^\s"'<>]+/g)].map(m => m[0]);

describe('botonesAccion', () => {
  it('dos tokens distintos por correo: misma id, distinta acción, distinto jti', () => {
    for (const [t, par] of [['caso', ['resuelto', 'sin_respuesta']], ['suscripcion', ['cancelar', 'mantener']]] as const) {
      const bloque = botonesAccion({ t, id: ID_LARGO, exp: EXP, urlBase: URL_BASE, secreto: SECRETO })!;
      const cargas = bloque.botones.map(b => {
        const i = inspeccionarAccion(b.url.split('/a/')[1]!, SECRETO);
        if (i.estado !== 'valido') throw new Error('token inválido');
        return i.carga;
      });
      expect(cargas.map(c => c.a)).toEqual(par);
      expect(cargas[0]!.id).toBe(ID_LARGO);
      expect(cargas[1]!.id).toBe(ID_LARGO);
      expect(cargas[0]!.jti).not.toBe(cargas[1]!.jti);
      expect(bloque.botones[0].url).not.toBe(bloque.botones[1].url);
    }
  });

  it('cada enlace mide menos de 300 caracteres, aun con un id largo', () => {
    const bloque = botonesAccion({ t: 'suscripcion', id: ID_LARGO, exp: EXP, urlBase: URL_BASE, secreto: SECRETO })!;
    for (const b of bloque.botones) expect(b.url.length).toBeLessThan(300);
  });

  it('determinista: un reintento produce exactamente el mismo contenido', () => {
    expect(botonesSeguimiento(caso, URL_BASE, SECRETO)).toEqual(botonesSeguimiento(caso, URL_BASE, SECRETO));
    expect(botonesSuscripcion(sus, URL_BASE, SECRETO)).toEqual(botonesSuscripcion(sus, URL_BASE, SECRETO));
  });

  it('revisión #74 (4): el jti lleva la identidad persistida del recordatorio; otro aviso, otros jti', () => {
    const jtis = (b: ReturnType<typeof botonesSeguimiento>) => b!.botones.map(x => {
      const i = inspeccionarAccion(new URL(x.url).pathname.slice(3), SECRETO, new Date(Date.parse(caso.creadoEn) + 1000));
      return i.estado === 'invalido' ? null : i.carga.jti;
    });
    const seg = caso.seguimiento!;
    const otroDia = { ...caso, seguimiento: { ...seg, programadoPara: new Date(Date.parse(seg.programadoPara) + 86_400_000).toISOString() } };
    const mismo = jtis(botonesSeguimiento(caso, URL_BASE, SECRETO));
    const otro = jtis(botonesSeguimiento(otroDia, URL_BASE, SECRETO));
    expect(mismo.every(Boolean) && otro.every(Boolean)).toBe(true);
    expect(otro[0]).not.toBe(mismo[0]);
    expect(otro[1]).not.toBe(mismo[1]);
    // El reintento del mismo recordatorio (mismo `seguimiento` guardado) conserva sus jti.
    expect(jtis(botonesSeguimiento(structuredClone(caso), URL_BASE, SECRETO))).toEqual(mismo);
  });

  it('aviso de suscripción: con secreto lleva html con los dos botones; sin secreto, `{}` (envío igual que antes)', () => {
    const texto = cuerpoAvisoSuscripcion(sus, URL_BASE);
    expect(htmlAvisoSuscripcion(texto, sus, URL_BASE, null)).toEqual({});
    process.env.ACTION_TOKEN_SECRET = SECRETO;
    reiniciarEnv();
    const conSecreto = cuerpoAvisoSuscripcion(sus, URL_BASE);
    const { html } = htmlAvisoSuscripcion(conSecreto, sus, URL_BASE, SECRETO);
    expect(html).toBeDefined();
    expect(html).toContain('>Cancelar</a>');
    expect(html).toContain('>Mantener</a>');
    expect(html).toContain('buzón de prueba');
    expect(htmlAvisoSuscripcion(conSecreto, sus, URL_BASE, SECRETO)).toEqual({ html }); // reintento idéntico
  });

  it('una carga que no se puede firmar deja el correo sin botones, nunca lo rompe', () => {
    expect(botonesAccion({ t: 'caso', id: 'corto', exp: EXP, urlBase: URL_BASE, secreto: SECRETO })).toBeNull();
    expect(botonesAccion({ t: 'caso', id: ID_LARGO, exp: EXP + 365 * 86_400, urlBase: URL_BASE, secreto: SECRETO })).toBeNull();
  });

  it('R9: sin secreto, o con uno corto, no hay botones', () => {
    for (const secreto of [undefined, null, '', 'corto']) {
      expect(botonesAccion({ t: 'caso', id: ID_LARGO, exp: EXP, urlBase: URL_BASE, secreto })).toBeNull();
    }
  });

  it('el texto plano trae las dos URL, «buzón de prueba» y «Respondes desde el correo»', () => {
    const { texto, html } = botonesSeguimiento(caso, URL_BASE, SECRETO)!;
    expect(urls(texto)).toHaveLength(2);
    for (const t of [texto, html]) {
      expect(t).toContain('buzón de prueba');
      expect(t).toContain('Respondes desde el correo');
    }
    expect(html).toContain('Sí, se resolvió');
    expect(html).toContain('No me han respondido');
  });

  it('los dos botones pesan lo mismo: el mismo estilo', () => {
    const { html } = botonesSuscripcion(sus, URL_BASE, SECRETO)!;
    const estilos = [...html.matchAll(/<a href="[^"]+" style="([^"]+)"/g)].map(m => m[1]);
    expect(estilos).toHaveLength(2);
    expect(estilos[0]).toBe(estilos[1]);
  });
});

describe('vencimiento de los tokens (05 §3, R8)', () => {
  it('seguimiento: nunca más que el caso', () => {
    expect(VIDA_CASO_MS).toBe(VENCE_CASO_S * 1000);
    expect(vencimientoSeguimiento(caso)! * 1000).toBe(Date.parse(caso.creadoEn) + VIDA_CASO_MS);
  });

  it('suscripción: hasta 7 días después del cobro, nunca más que el registro', () => {
    const exp = vencimientoSuscripcion(sus)! * 1000;
    expect(exp).toBeLessThanOrEqual(Date.parse(sus.venceEn));
    expect(exp).toBeGreaterThan(Date.parse(`${sus.datos!.fechaCobro}T00:00:00Z`) + 6 * 86_400_000);
    expect(vencimientoSuscripcion({ ...sus, venceEn: '2026-12-20T00:00:00.000Z' })! * 1000).toBe(Date.parse('2026-12-20T00:00:00.000Z'));
  });
});

describe('enganche en los correos', () => {
  it('sin secreto, el correo de seguimiento queda byte a byte como hoy (mismo objeto)', () => {
    const cuerpo = cuerpoAviso(caso, caso.envio!.enviadoEn!, URL_BASE);
    expect(conBotonesSeguimiento(cuerpo, caso, URL_BASE, null)).toBe(cuerpo);
    expect(insertarBotones(cuerpo, null)).toBe(cuerpo);
  });

  it('con secreto: los botones van después del saludo y antes de «Abrir mi reclamo»; el enlace al caso se mantiene', () => {
    const cuerpo = cuerpoAviso(caso, caso.envio!.enviadoEn!, URL_BASE);
    const con = conBotonesSeguimiento(cuerpo, caso, URL_BASE, SECRETO);
    expect(con.asunto).toBe(cuerpo.asunto);
    const [saludo] = cuerpo.texto.split('\n\n');
    expect(con.texto.startsWith(`${saludo}\n\nSí, se resolvió: ${URL_BASE}/a/`)).toBe(true);
    expect(con.texto.indexOf('Sí, se resolvió')).toBeLessThan(con.texto.indexOf('Abrir mi reclamo'));
    expect(con.texto.endsWith(cuerpo.texto.slice(cuerpo.texto.indexOf('\n\n')))).toBe(true);
    expect(con.html).toContain(`${URL_BASE}/caso/${caso.id}`);
    expect(con.html!.indexOf('Sí, se resolvió')).toBeLessThan(con.html!.indexOf('Abrir mi reclamo'));
  });

  it('sin secreto, el aviso de suscripción queda byte a byte como hoy; con secreto lleva los dos enlaces', () => {
    delete process.env.ACTION_TOKEN_SECRET;
    reiniciarEnv();
    const hoy = cuerpoAvisoSuscripcion(sus, URL_BASE);
    expect(hoy).toBe([
      `Hola, ${sus.persona!.nombre}. Tu prueba gratis de Cine Demo termina el 19 de diciembre de 2026. Ya dejamos lista la cancelación: tú decides.`,
      `Decidir ahora: ${URL_BASE}/suscripcion/${sus.id}`,
      'No cancelamos nada sin ti.',
    ].join('\n\n'));

    process.env.ACTION_TOKEN_SECRET = SECRETO;
    reiniciarEnv();
    const con = cuerpoAvisoSuscripcion(sus, URL_BASE);
    expect(con).toContain(`Cancelar: ${URL_BASE}/a/`);
    expect(con).toContain(`Mantener: ${URL_BASE}/a/`);
    expect(con).toBe(cuerpoAvisoSuscripcion(sus, URL_BASE)); // reintento idéntico
    expect(con.indexOf('Cancelar:')).toBeLessThan(con.indexOf('Decidir ahora'));
  });

  it('EV-60: ninguna URL de los correos cambia estado por GET (solo /a/, /caso/ y /suscripcion/)', () => {
    process.env.ACTION_TOKEN_SECRET = SECRETO;
    reiniciarEnv();
    const seguimiento = conBotonesSeguimiento(cuerpoAviso(caso, caso.envio!.enviadoEn!, URL_BASE), caso, URL_BASE, SECRETO);
    const todas = [...urls(seguimiento.texto), ...urls(seguimiento.html!), ...urls(cuerpoAvisoSuscripcion(sus, URL_BASE))];
    expect(todas.length).toBeGreaterThanOrEqual(6);
    for (const u of todas) {
      const ruta = new URL(u.replace(/&amp;/g, '&')).pathname;
      expect(ruta).toMatch(/^\/(a|caso|suscripcion)\/[A-Za-z0-9_.-]+$/);
      expect(ruta.startsWith('/api/')).toBe(false);
    }
  });
});
