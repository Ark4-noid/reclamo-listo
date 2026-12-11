// Exclusión entre `asegurarAviso` y `decidir`, contra las DOS implementaciones del contrato: el repositorio
// de Redis (sobre el almacén simulado) y el de memoria que usan los falsos. Las garantías son las mismas.
import { describe, expect, it } from 'vitest';
import { T0 } from './ayudas';
import { HORA, REPOSITORIOS, avisos, codigo, leer, mensajero, preparar, solicitudes } from './bancoMensajero';

const EN_T0 = new Date(T0).toISOString();

describe.each(REPOSITORIOS)('exclusión con el repositorio de %s', (repositorio) => {
  const banco = () => preparar({ repositorio });

  it('aviso inmediato detenido ANTES de la marca, candado vencido y «Mantener» confirmado: el envío viejo no llega a Resend', async () => {
    const b = banco();
    const s = await b.vigilando({ fechaCobroManual: '2026-12-13' }); // cobro mañana: aviso inmediato
    const m = mensajero();
    const pausa = b.retenerAntesDeMarcar();
    const asegurar = m.asegurarAviso(s.id, b.deps);
    await pausa.detenida;
    b.avanzar(61); // el candado de 60 s venció; todavía no hay marca ni llamada al proveedor

    const { suscripcion } = await m.decidir(s.id, 'mantener', b.deps);
    expect(suscripcion).toMatchObject({ estado: 'mantenida', aviso: { correo: { estado: 'cancelado' } } });

    pausa.soltar();
    await asegurar; // perdió el candado: aborta sin llamar al proveedor
    expect(b.resend.llamadas).toHaveLength(0);
    expect(avisos(b)).toHaveLength(0);
    expect(await leer(b, s.id)).toEqual(suscripcion); // el registro dice la verdad: no salió ningún aviso
    expect(await b.repo.hayEnvioEnVuelo(s.id)).toBe(false); // y no quedó ninguna marca
  });

  it('detenido antes de la marca y el candado lo tiene otra petición: tampoco llama al proveedor', async () => {
    const b = banco();
    const s = await b.vigilando({ segundosAviso: 2 * HORA });
    const pausa = b.retenerAntesDeMarcar();
    const asegurar = mensajero().asegurarAviso(s.id, b.deps);
    await pausa.detenida;
    b.avanzar(61);
    const otro = await b.repo.tomarCandadoEnvio(s.id);
    expect(otro).toEqual(expect.any(String));

    pausa.soltar();
    await asegurar;
    expect(b.resend.llamadas).toHaveLength(0);
    expect(await b.repo.hayEnvioEnVuelo(s.id)).toBe(false);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'pendiente', en: EN_T0 });
  });

  it('solicitud detenida antes de la marca y candado vencido: la repite otra petición y la vieja no envía', async () => {
    const b = banco();
    const s = await b.vigilando({ correoPermitido: false });
    const m = mensajero();
    const pausa = b.retenerAntesDeMarcar();
    const primera = m.decidir(s.id, 'cancelar', b.deps);
    await pausa.detenida;
    b.avanzar(61);

    const { suscripcion } = await m.decidir(s.id, 'cancelar', b.deps);
    expect(suscripcion.estado).toBe('solicitud_enviada');
    pausa.soltar();
    expect(await codigo(primera)).toBe('ENVIO_EN_CURSO');
    expect(b.resend.llamadas.filter(l => l.clave === `cancelacion:${s.id}`)).toHaveLength(1);
    expect(await leer(b, s.id)).toEqual(suscripcion);
  });

  it('aviso inmediato en vuelo dentro de Resend y candado vencido: «Mantener» no se confirma hasta que termina', async () => {
    const b = banco();
    const s = await b.vigilando({ fechaCobroManual: '2026-12-13' });
    const m = mensajero();
    const envio = b.retenerEnvio();
    const asegurar = m.asegurarAviso(s.id, b.deps);
    await envio.enVuelo;
    b.avanzar(61);

    expect(await codigo(m.decidir(s.id, 'mantener', b.deps))).toBe('ENVIO_EN_CURSO');
    expect((await leer(b, s.id)).decision).toBeNull();

    envio.soltar();
    await asegurar;
    expect(avisos(b)).toHaveLength(1); // el aviso salió ANTES de cualquier decisión
    const { suscripcion } = await m.decidir(s.id, 'mantener', b.deps);
    expect(suscripcion.estado).toBe('mantenida');
    expect(await leer(b, s.id)).toEqual(suscripcion); // ninguna escritura tardía lo cambió
  });

  it('quien perdió el candado no escribe: el registro queda como lo dejó el nuevo dueño', async () => {
    const b = banco();
    const s = await b.vigilando({ segundosAviso: 2 * HORA });
    const m = mensajero();
    const envio = b.retenerEnvio();
    const asegurar = m.asegurarAviso(s.id, b.deps);
    await envio.enVuelo;
    b.avanzar(61);
    const otro = await b.repo.tomarCandadoEnvio(s.id);
    expect(otro).toEqual(expect.any(String));
    const antes = await leer(b, s.id);

    envio.soltar();
    await asegurar; // Resend aceptó, pero esta petición ya no es dueña del candado
    expect(await leer(b, s.id)).toEqual(antes);
    expect(antes.aviso!.correo).toMatchObject({ estado: 'pendiente', en: EN_T0 });
    await b.repo.soltarCandadoEnvio(s.id, otro!);

    // El envío incierto se reconcilia con la misma clave, y la decisión lo cancela.
    const { suscripcion } = await m.decidir(s.id, 'mantener', b.deps);
    expect(suscripcion.aviso!.correo).toMatchObject({ estado: 'cancelado', idProveedor: 're_1' });
    expect(b.resend.cancelados).toEqual(['re_1']);
    expect(avisos(b)).toHaveLength(1);
  });

  it('escritura cercada y marca de vuelo: el contrato, operación por operación', async () => {
    const b = banco();
    const s = await b.vigilando({ segundosAviso: 2 * HORA });
    const token = (await b.repo.tomarCandadoEnvio(s.id))!;
    expect(await codigo(b.repo.guardarConCandado(s.id, 'token-ajeno', { fechaCobroManual: '2026-12-20' }))).toBe('ENVIO_EN_CURSO');
    expect(await b.repo.guardarConCandado(s.id, token, { fechaCobroManual: '2026-12-20' })).toMatchObject({ fechaCobroManual: '2026-12-20' });

    expect(await codigo(b.repo.marcarEnvioEnVuelo(s.id, 'token-ajeno'))).toBe('ENVIO_EN_CURSO');
    expect(await b.repo.hayEnvioEnVuelo(s.id)).toBe(false); // la marca rechazada no queda puesta
    const antes = await leer(b, s.id);
    const marca = (await b.repo.marcarEnvioEnVuelo(s.id, token))!;
    expect(marca).toEqual(expect.any(String));
    expect(await leer(b, s.id)).toEqual(antes); // comprobar el candado no cambia el registro
    expect(await b.repo.hayEnvioEnVuelo(s.id)).toBe(true);
    expect(await b.repo.marcarEnvioEnVuelo(s.id, token)).toBeNull(); // ya hay un envío en vuelo

    await b.repo.desmarcarEnvioEnVuelo(s.id, 'marca-ajena');
    expect(await b.repo.hayEnvioEnVuelo(s.id)).toBe(true);
    b.avanzar(61); // el candado venció; la marca sigue
    expect(await codigo(b.repo.guardarConCandado(s.id, token, { fechaCobroManual: '2026-12-21' }))).toBe('ENVIO_EN_CURSO');
    expect(await b.repo.hayEnvioEnVuelo(s.id)).toBe(true);
    b.avanzar(269); // 330 s desde que se puso
    expect(await b.repo.hayEnvioEnVuelo(s.id)).toBe(false);

    const otra = (await b.repo.tomarCandadoEnvio(s.id))!;
    const nueva = (await b.repo.marcarEnvioEnVuelo(s.id, otra))!;
    await b.repo.desmarcarEnvioEnVuelo(s.id, nueva);
    expect(await b.repo.hayEnvioEnVuelo(s.id)).toBe(false);
  });

  it('dos asegurarAviso a la vez: una sola llamada al proveedor', async () => {
    const b = banco();
    const s = await b.vigilando({ segundosAviso: 60 });
    b.resend.alEnviar(() => new Promise(r => setTimeout(r, 30)));
    const m = mensajero();
    await Promise.all([m.asegurarAviso(s.id, b.deps), m.asegurarAviso(s.id, b.deps), m.asegurarAviso(s.id, b.deps)]);
    expect(b.resend.llamadas).toHaveLength(1);
    expect((await leer(b, s.id)).aviso!.correo).toMatchObject({ estado: 'hecho', idProveedor: 're_1' });
  });

  it('asegurarAviso y decidir a la vez: después de decidir no queda ningún aviso vivo', async () => {
    for (const primero of ['aviso', 'decision'] as const) {
      for (const opcion of ['cancelar', 'mantener'] as const) {
        const b = banco();
        const s = await b.vigilando({ segundosAviso: 60 });
        b.resend.alEnviar(() => new Promise(r => setTimeout(r, 30)));
        const m = mensajero();
        await Promise.all(primero === 'aviso'
          ? [m.asegurarAviso(s.id, b.deps), m.decidir(s.id, opcion, b.deps)]
          : [m.decidir(s.id, opcion, b.deps), m.asegurarAviso(s.id, b.deps)]);

        const final = await leer(b, s.id);
        expect(final.estado).toBe(opcion === 'cancelar' ? 'solicitud_enviada' : 'mantenida');
        expect(final.aviso!.correo!.estado).toBe('cancelado');
        expect(b.resend.cancelados).toEqual(avisos(b).map(e => e.id)); // todo aviso aceptado quedó cancelado
        const llamadas = b.resend.llamadas.length;
        await m.asegurarAviso(s.id, b.deps);
        expect(b.resend.llamadas).toHaveLength(llamadas);
      }
    }
  });

  it('doble «Cancelar» simultáneo: un solo envío; «Cancelar» y «Mantener» simultáneos: gana una sola', async () => {
    const b = banco();
    const s = await b.vigilando({ segundosAviso: 60 });
    b.resend.alEnviar(() => new Promise(r => setTimeout(r, 40)));
    const m = mensajero();
    const [uno, dos] = await Promise.all([m.decidir(s.id, 'cancelar', b.deps), m.decidir(s.id, 'cancelar', b.deps)]);
    expect(solicitudes(b)).toHaveLength(1);
    expect(b.resend.llamadas.filter(l => l.clave === `cancelacion:${s.id}`)).toHaveLength(1);
    expect(uno.suscripcion).toEqual(dos.suscripcion);

    const c = banco();
    const t = await c.vigilando({ segundosAviso: 60 });
    c.resend.alEnviar(() => new Promise(r => setTimeout(r, 40)));
    const r = await Promise.allSettled([m.decidir(t.id, 'cancelar', c.deps), m.decidir(t.id, 'mantener', c.deps)]);
    const perdedoras = r.filter(x => x.status === 'rejected');
    expect(perdedoras).toHaveLength(1);
    expect(perdedoras[0]!.status === 'rejected' && perdedoras[0]!.reason).toMatchObject({ codigo: 'DECISION_YA_TOMADA' });
    const final = await leer(c, t.id);
    expect(solicitudes(c)).toHaveLength(final.estado === 'solicitud_enviada' ? 1 : 0);
  });

  it('«Cancelar» muere tras enviar → «Mantener» responde DECISION_YA_TOMADA → repetir «Cancelar» termina sin segundo envío', async () => {
    const b = banco();
    const s = await b.vigilando({ segundosAviso: 60 });
    await mensajero().asegurarAviso(s.id, b.deps);
    b.fallarGuardar(c => c.estado === 'solicitud_enviada');
    await expect(mensajero().decidir(s.id, 'cancelar', b.deps)).rejects.toThrow('la función murió');
    expect(await codigo(mensajero().decidir(s.id, 'mantener', b.deps))).toBe('DECISION_YA_TOMADA');
    const { suscripcion } = await mensajero().decidir(s.id, 'cancelar', b.deps);
    expect(suscripcion).toMatchObject({ estado: 'solicitud_enviada', decision: { correo: { estado: 'hecho', idProveedor: 're_2' } } });
    expect(solicitudes(b)).toHaveLength(1);
    expect(b.resend.cancelados).toEqual(['re_1']);
  });
});
