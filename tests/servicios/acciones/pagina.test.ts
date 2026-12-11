import { describe, expect, it } from 'vitest';
import { estadoPagina } from '@/services/acciones/pagina';
import { yaDecidido } from '@/components/acciones/textosAccion';
import { confirmarAccion } from '@/services/acciones/confirmar';
import { verificarAccion } from '@/lib/accion';
import { ID_CASO, OTRO_SECRETO, SECRETO, crearBancoAcciones } from './banco';

describe('estadoPagina — estados de /a/[token]', () => {
  it('válido: la opción del correo viene marcada (EV-52)', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    for (const a of ['resuelto', 'sin_respuesta'] as const) {
      const e = await estadoPagina(b.token('caso', ID_CASO, a), SECRETO, b.deps);
      expect(e).toMatchObject({ estado: 'listo', marcada: a, fija: false, destino: `/caso/${ID_CASO}` });
    }
  });

  it('inválido: formato roto, firma cambiada u otro secreto, sin revelar nada (EV-55)', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto');
    for (const t of ['', 'abc', `${token}x`, token.replace('.', '.A'), b.token('caso', ID_CASO, 'resuelto', { secreto: OTRO_SECRETO })]) {
      expect(await estadoPagina(t, SECRETO, b.deps)).toEqual({ estado: 'invalido' });
    }
  });

  it('vencido: ofrece abrir el caso (EV-56)', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto', { exp: Math.floor(b.ahora().getTime() / 1000) + 5 });
    b.avanzar(6);
    expect(await estadoPagina(token, SECRETO, b.deps)).toEqual({ estado: 'vencido', t: 'caso', destino: `/caso/${ID_CASO}` });
  });

  it('registro inexistente (R8): «Este caso ya venció»', async () => {
    const b = crearBancoAcciones();
    expect(await estadoPagina(b.token('caso', 'caso_que_ya_vencio_00001', 'resuelto'), SECRETO, b.deps))
      .toEqual({ estado: 'inexistente', t: 'caso' });
  });

  it('revisión #74 (8): token Y registro vencidos: «Este caso ya venció», no un enlace al caso', async () => {
    const b = crearBancoAcciones();
    const token = b.token('caso', 'caso_que_ya_vencio_00001', 'resuelto', { exp: Math.floor(b.ahora().getTime() / 1000) + 5 });
    b.avanzar(6);
    expect(await estadoPagina(token, SECRETO, b.deps)).toEqual({ estado: 'inexistente', t: 'caso' });
  });

  it('ya decidido: muestra qué se decidió y no ofrece confirmar (EV-54)', async () => {
    const b = crearBancoAcciones();
    const id = await b.suscripcion();
    await confirmarAccion(verificarAccion(b.token('suscripcion', id, 'cancelar'), SECRETO, b.ahora()), undefined, b.deps);
    const e = await estadoPagina(b.token('suscripcion', id, 'mantener'), SECRETO, b.deps);
    expect(e).toMatchObject({ estado: 'decidido', decision: 'cancelar' });
    expect(yaDecidido('cancelar')).toBe('Ya nos dijiste que cancelas.');
  });

  it('decisión a medias: «Terminar» con la misma opción fija (R1)', async () => {
    const b = crearBancoAcciones();
    const id = await b.suscripcion();
    b.sus.resend.fallarProximo('application_error', 500);
    await expect(b.contenedor.suscripciones!.decidir(id, 'cancelar', b.sus.deps)).rejects.toThrow();
    const e = await estadoPagina(b.token('suscripcion', id, 'mantener'), SECRETO, b.deps);
    expect(e).toMatchObject({ estado: 'listo', marcada: 'cancelar', fija: true });
  });

  it('en curso: otra pestaña está confirmando este mismo enlace', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso();
    const token = b.token('caso', ID_CASO, 'resuelto');
    const { jti, exp } = verificarAccion(token, SECRETO, b.ahora());
    await b.deps.registro.reservar(jti, { estado: 'pendiente', opcion: 'resuelto', desde: b.ahora().getTime() }, exp * 1000);
    expect(await estadoPagina(token, SECRETO, b.deps)).toMatchObject({ estado: 'en_curso', opcion: 'resuelto' });
    b.avanzar(31); // reserva abandonada: se vuelve a ofrecer
    expect(await estadoPagina(token, SECRETO, b.deps)).toMatchObject({ estado: 'listo' });
  });

  it('no disponible: el caso todavía no admite la respuesta', async () => {
    const b = crearBancoAcciones();
    b.sembrarCaso({ estado: 'listo_para_aprobar', seguimiento: null });
    expect(await estadoPagina(b.token('caso', ID_CASO, 'resuelto'), SECRETO, b.deps)).toMatchObject({ estado: 'no_disponible' });
  });
});

describe('GET sin efectos (R2)', () => {
  it('EV-105 y EV-50: cien lecturas con el seguimiento vencido no escriben nada ni hacen la transición perezosa', async () => {
    const b = crearBancoAcciones();
    const caso = b.sembrarCaso(); // programadoPara = ahora: `leer` haría la transición a toca_seguimiento
    const id = await b.suscripcion();
    b.avanzar(3600); // el aviso de la suscripción también ya llegó: `leer` la pasaría a toca_decidir
    const tokens = [
      b.token('caso', ID_CASO, 'resuelto'), b.token('caso', ID_CASO, 'sin_respuesta'),
      b.token('suscripcion', id, 'cancelar'), b.token('suscripcion', id, 'mantener'),
    ];
    const volcar = async (a: typeof b.almacen) => Promise.all(a.claves().sort().map(async k => [k, await a.get(k).catch(() => '(lista)')]));
    const foto = async () => JSON.stringify({ casos: [...b.casos.entries()], acciones: await volcar(b.almacen), sus: await volcar(b.sus.almacen) });
    const antesSus = JSON.stringify(await b.sus.repo.leerSinEfectos(id));
    const antes = await foto();
    const escrituras = { ...b.escrituras };
    for (let i = 0; i < 100; i += 1) await estadoPagina(tokens[i % tokens.length]!, SECRETO, b.deps);
    expect(b.escrituras).toEqual(escrituras);
    expect(await foto()).toBe(antes);
    expect(JSON.stringify(await b.sus.repo.leerSinEfectos(id))).toBe(antesSus);
    expect(b.casos.get(ID_CASO)).toEqual(caso);
    expect(b.casos.get(ID_CASO)!.estado).toBe('enviado');
  });
});
