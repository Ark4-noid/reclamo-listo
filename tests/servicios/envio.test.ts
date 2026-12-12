import { describe, expect, it } from 'vitest';
import { AprobarRespuesta, Caso, ErrorReclamo, textoCarta, type ProblemaCarta } from '@/contracts';
import { casoEjemploEnviado } from '@/fakes';
import { crearMensajero, type OpcionesMensajero } from '@/services';
import { VENTANA_IDEMPOTENCIA_MS } from '@/services/mensajero';
import { BUZON, PERSONA, T0, crearBanco, huella, type Banco } from './ayudas';

const URL_BASE = 'https://reclamolisto.test';

function mensajero(o: Partial<OpcionesMensajero> = {}) {
  return crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: URL_BASE, ...o }).aprobarYEnviar;
}

const codigo = async (p: Promise<unknown>): Promise<string> => {
  const e = await p.then(() => null, (x: unknown) => x);
  if (!(e instanceof ErrorReclamo)) throw new Error(`se esperaba un ErrorReclamo y llegó ${String(e)}`);
  return e.codigo;
};

const cartas = (b: Banco) => b.resend.llamadas.filter(l => l.clave.startsWith('correo:'));
const avisos = (b: Banco) => b.resend.llamadas.filter(l => l.clave.startsWith('aviso:'));

describe('aprobarYEnviar', () => {
  it('envía un solo correo al buzón de demostración con la carta, reclamo.pdf y el ticket, y programa el aviso', async () => {
    const b = crearBanco();
    const listo = await b.casoListo();
    expect(b.resend.llamadas).toHaveLength(0); // nada sale antes de la aprobación

    b.avanzar(30);
    const respuesta = AprobarRespuesta.parse(await mensajero()(listo.id, 1, b.deps));
    const { caso } = respuesta;
    const en = new Date(T0 + 30_000).toISOString();

    // Un correo de carta y un aviso programado. Nada más.
    expect(b.resend.enviados.map(e => e.clave)).toEqual([`correo:${listo.id}:v1`, `aviso:${listo.id}`]);
    const carta = b.resend.enviados[0]!.mensaje;
    expect(carta).toMatchObject({ to: BUZON, cc: PERSONA.correo, replyTo: PERSONA.correo, subject: listo.carta!.asunto });
    expect(carta.attachments?.map(a => [a.filename, a.contentType])).toEqual([['reclamo.pdf', 'application/pdf'], ['ticket.png', 'image/png']]);
    expect(carta.text.startsWith('[Demostración de Reclamo Listo. Canal real encontrado: atencion@coppel.com. Este correo se envió a un buzón de prueba.]')).toBe(true);
    expect(carta.text).toContain(textoCarta(listo.carta!));
    expect(carta.text).toContain('Atención a clientes Coppel');
    expect(carta.text.endsWith(`Atentamente,\n\n${PERSONA.nombre}\n${PERSONA.correo}`)).toBe(true);
    expect(carta.html).toContain('Ley Federal de Protección al Consumidor');
    expect(carta.html).toContain('Pantalla LED 55&quot; 4K'); // el texto de la carta va escapado
    expect(carta).not.toHaveProperty('scheduledAt');
    // El canal real de la tienda solo aparece como texto: nunca es destinatario.
    expect(JSON.stringify([carta.to, carta.cc])).not.toContain('coppel');

    // El PDF adjunto es el mismo que se descarga después, y su huella queda guardada.
    const pdfAdjunto = carta.attachments![0]!.content;
    expect(caso.envio).toEqual({
      modo: 'demo', cartaVersion: 1, para: BUZON, asunto: listo.carta!.asunto, canalMostrado: 'atencion@coppel.com',
      copiaALaPersona: true, pdfSha256: huella(pdfAdjunto),
      correo: { estado: 'hecho', clave: `correo:${listo.id}:v1`, idProveedor: 're_1', en }, enviadoEn: en,
      persona: listo.persona, pais: listo.pais, carta: listo.carta,
      pdfBase64: Buffer.from(pdfAdjunto).toString('base64'),
    });
    b.avanzar(86_400);
    expect(huella(await b.deps.pdf.generar((await b.repo.leer(listo.id))!))).toBe(caso.envio!.pdfSha256);

    // Aviso: a la persona, programado para la fecha del seguimiento, sin adjuntos.
    const aviso = b.resend.enviados[1]!.mensaje;
    expect(caso.seguimiento).toEqual({
      programadoPara: '2026-12-18T15:00:30.000Z', // 5 días hábiles desde el sábado 12
      aviso: { estado: 'hecho', clave: `aviso:${listo.id}`, idProveedor: 're_2', en },
      respuesta: 'pendiente', respondidoEn: null,
    });
    expect(aviso).toMatchObject({ to: PERSONA.correo, subject: 'Hoy toca revisar tu reclamo a Coppel', scheduledAt: '2026-12-18T15:00:30.000Z' });
    expect(aviso).not.toHaveProperty('attachments');
    expect(aviso).not.toHaveProperty('cc');
    expect(aviso.text).toBe(
      'Hola, Mariana Torres. El 12 de diciembre de 2026 enviamos tu reclamo a Coppel. Revisa tu correo: ¿te respondieron?\n\n' +
      `Abrir mi reclamo: ${URL_BASE}/caso/${listo.id}\n\nSi no te respondieron, ya tenemos listo tu reclamo ante Profeco.`,
    );
    expect(aviso.html).toContain(`href="${URL_BASE}/caso/${listo.id}"`);

    expect(caso.estado).toBe('enviado');
    expect(respuesta.pasos).toEqual([
      { paso: 'pdf', ok: true, texto: 'PDF generado' },
      { paso: 'correo', ok: true, texto: 'Correo enviado al buzón de prueba' },
      { paso: 'seguimiento', ok: true, texto: 'Recordatorio para el 18 de diciembre de 2026' },
    ]);
  });

  it('doble aprobación simultánea: una sola llamada de envío', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    // El envío tarda: la segunda petición llega mientras la primera tiene el candado.
    b.resend.alEnviar(() => new Promise(r => setTimeout(r, 30)));
    const aprobar = mensajero();
    const resultados = await Promise.allSettled([aprobar(id, 1, b.deps), aprobar(id, 1, b.deps), aprobar(id, 1, b.deps)]);

    expect(resultados.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    for (const r of resultados) {
      if (r.status === 'rejected') expect(r.reason).toMatchObject({ codigo: 'ENVIO_EN_CURSO' });
    }
    expect(cartas(b)).toHaveLength(1);
    expect(avisos(b)).toHaveLength(1);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'enviado' });

    // La página espera y vuelve a pedir: recibe el resultado existente, sin otro envío.
    const despues = await aprobar(id, 1, b.deps);
    expect(despues.caso.estado).toBe('enviado');
    expect(despues.pasos.every(p => p.ok)).toBe(true);
    expect(b.resend.llamadas).toHaveLength(2);
    // El candado quedó libre.
    expect(await b.repo.tomarCandadoEnvio(id)).toEqual(expect.any(String));
  });

  it('si el envío tarda más de 60 s y otra petición toma el candado, la primera no se lo quita al terminar', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    let deOtra: string | null = null;
    let primera = true;
    b.resend.alEnviar(async () => {
      if (!primera) return;
      primera = false;
      b.avanzar(61); // el candado de la primera petición venció
      deOtra = await b.repo.tomarCandadoEnvio(id); // otra petición lo toma
    });
    const { caso } = await mensajero()(id, 1, b.deps);
    expect(caso.estado).toBe('enviado');
    expect(deOtra).toEqual(expect.any(String));
    // La primera terminó y soltó con SU token: el candado sigue siendo de la otra.
    expect(await b.repo.tomarCandadoEnvio(id)).toBeNull();
    await b.repo.soltarCandadoEnvio(id, deOtra!);
    expect(await b.repo.tomarCandadoEnvio(id)).toEqual(expect.any(String));
    expect(cartas(b)).toHaveLength(1);
  });

  it('falla después del envío y antes de guardar hecho: el reintento usa la misma clave y el mismo destinatario', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    b.fallarGuardar(c => c.envio?.correo.estado === 'hecho');
    await expect(mensajero()(id, 1, b.deps)).rejects.toThrow('la función murió');

    // No se sabe si Resend envió: queda `pendiente`, el estado no cambió y el candado se soltó.
    const interrumpido = (await b.repo.leer(id))!;
    expect(interrumpido).toMatchObject({ estado: 'listo_para_aprobar', seguimiento: null, envio: { para: BUZON, correo: { estado: 'pendiente', idProveedor: null } } });
    expect(b.resend.enviados).toHaveLength(1);

    // Reintento, incluso otro día y con otra configuración: mismo registro, misma clave, mismo contenido.
    b.avanzar(3 * 3600);
    const { caso } = await mensajero({ buzonDemo: 'otro-buzon@reclamolisto.test', permitidos: [] })(id, 1, b.deps).catch(async () => {
      // Con otro buzón configurado el servicio de correo rechazaría un destino nuevo; aquí se reutiliza el guardado.
      throw new Error('el reintento debía reutilizar el registro guardado');
    });
    const [primera, segunda] = cartas(b);
    expect(cartas(b)).toHaveLength(2);
    expect(segunda!.clave).toBe(primera!.clave);
    expect(segunda!.mensaje.to).toBe(BUZON);
    expect(segunda!.mensaje.cc).toBe(PERSONA.correo);
    expect(segunda!.mensaje).toEqual(primera!.mensaje); // Resend lo reconoce como el mismo correo
    expect(b.resend.enviados.filter(e => e.clave.startsWith('correo:'))).toHaveLength(1);
    expect(caso).toMatchObject({
      estado: 'enviado',
      envio: { para: BUZON, pdfSha256: interrumpido.envio!.pdfSha256, correo: { estado: 'hecho', idProveedor: 're_1', clave: interrumpido.envio!.correo.clave } },
    });
  });

  it('envío incierto y reintento fuera de la ventana de idempotencia: no se reenvía, nunca salen dos cartas', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    b.fallarGuardar(c => c.envio?.correo.estado === 'hecho');
    await expect(mensajero()(id, 1, b.deps)).rejects.toThrow('la función murió');
    const primerIntento = new Date(T0).toISOString();
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: { correo: { estado: 'pendiente', en: primerIntento } } });
    expect(cartas(b)).toHaveLength(1);

    // Dentro de la ventana todavía se puede reintentar con la misma clave… pero aquí pasan 25 horas:
    // Resend ya olvidó la clave y un reenvío sería una segunda carta.
    expect(VENTANA_IDEMPOTENCIA_MS).toBe(23 * 3_600_000);
    b.avanzar(25 * 3600);
    const { caso, pasos } = await mensajero()(id, 1, b.deps);

    expect(cartas(b)).toHaveLength(1); // no hubo otra llamada de envío de la carta
    expect(b.resend.enviados.filter(e => e.clave.startsWith('correo:'))).toHaveLength(1);
    expect(caso).toMatchObject({
      estado: 'enviado',
      envio: { para: BUZON, enviadoEn: primerIntento, correo: { estado: 'hecho', idProveedor: null, en: primerIntento, clave: `correo:${id}:v1` } },
      seguimiento: { respuesta: 'pendiente' },
    });
    expect(pasos.map(p => p.ok)).toEqual([true, true, true]);
    // Y sigue sin reenviar en llamadas posteriores.
    await mensajero()(id, 1, b.deps);
    expect(cartas(b)).toHaveLength(1);
  });

  it('justo antes de las 23 horas el reintento todavía usa la misma clave y Resend no duplica', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    b.fallarGuardar(c => c.envio?.correo.estado === 'hecho');
    await expect(mensajero()(id, 1, b.deps)).rejects.toThrow('la función murió');
    b.avanzar(23 * 3600 - 60);
    const { caso } = await mensajero()(id, 1, b.deps);
    expect(cartas(b)).toHaveLength(2);
    expect(b.resend.enviados.filter(e => e.clave.startsWith('correo:'))).toHaveLength(1);
    expect(caso).toMatchObject({ estado: 'enviado', envio: { correo: { estado: 'hecho', idProveedor: 're_1' } } });
  });

  it('rechazo definitivo de Resend y reintento pasadas 23 h: no salió nada, así que el reintento SÍ envía', async () => {
    for (const [nombre, estado] of [['validation_error', 422], ['rate_limit_exceeded', 429], ['invalid_api_key', 403]] as const) {
      const b = crearBanco();
      const { id } = await b.casoListo();
      b.resend.fallarProximo(nombre, estado);
      expect(await codigo(mensajero()(id, 1, b.deps))).toBe('CORREO_FALLO');
      expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: { correo: { estado: 'fallo', idProveedor: null } } });
      expect(b.resend.enviados).toHaveLength(0);

      b.avanzar(25 * 3600);
      const { caso } = await mensajero()(id, 1, b.deps);
      const reintento = new Date(T0 + 25 * 3_600_000).toISOString();
      expect(b.resend.enviados.filter(e => e.clave.startsWith('correo:'))).toHaveLength(1); // la carta salió, una vez
      expect(caso).toMatchObject({
        estado: 'enviado',
        envio: { enviadoEn: reintento, correo: { estado: 'hecho', idProveedor: 're_1', en: reintento, clave: `correo:${id}:v1` } },
      });
    }
  });

  it('tras un rechazo, la ventana de idempotencia cuenta desde el reintento: si ese queda incierto, no hay segunda carta', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    b.resend.fallarProximo('validation_error', 422);
    expect(await codigo(mensajero()(id, 1, b.deps))).toBe('CORREO_FALLO');

    // 25 h después el reintento envía, pero la función muere antes de guardar «hecho».
    b.avanzar(25 * 3600);
    b.fallarGuardar(c => c.envio?.correo.estado === 'hecho');
    await expect(mensajero()(id, 1, b.deps)).rejects.toThrow('la función murió');
    const reintento = new Date(T0 + 25 * 3_600_000).toISOString();
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: { correo: { estado: 'pendiente', en: reintento } } });

    // Otras 25 h: Resend ya olvidó la clave. Incierto y fuera de la ventana → no se reenvía.
    b.avanzar(25 * 3600);
    const { caso } = await mensajero()(id, 1, b.deps);
    expect(b.resend.enviados.filter(e => e.clave.startsWith('correo:'))).toHaveLength(1);
    expect(caso).toMatchObject({ estado: 'enviado', envio: { correo: { estado: 'hecho', idProveedor: null, en: reintento } } });
  });

  it('resultado incierto (error del proveedor sin saber si llegó) y reintento pasadas 23 h: no se reenvía', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    b.resend.fallarProximo('application_error', 500); // no se sabe si Resend alcanzó a enviar
    expect(await codigo(mensajero()(id, 1, b.deps))).toBe('CORREO_FALLO');
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: { correo: { estado: 'pendiente', en: new Date(T0).toISOString() } } });
    b.avanzar(24 * 3600);
    const { caso } = await mensajero()(id, 1, b.deps);
    expect(cartas(b)).toHaveLength(1);
    expect(caso).toMatchObject({ estado: 'enviado', envio: { correo: { estado: 'hecho', idProveedor: null } } });
  });

  it('si un registro anterior sin PDF congelado regenera otra huella, no se envía ni se cambia la huella', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    b.fallarGuardar(c => c.envio?.correo.estado === 'hecho');
    await expect(mensajero()(id, 1, b.deps)).rejects.toThrow('la función murió');
    const registrado = { ...(await b.repo.leer(id))!.envio!, pdfBase64: null };
    await b.repo.guardar(id, { envio: registrado });

    // Un despliegue cambió el PDF entre intentos de un envío anterior a v2.
    const pdfReal = b.deps.pdf;
    b.deps.pdf = { generar: async caso => new Uint8Array([...(await pdfReal.generar(caso)), 10]) };
    const error = await mensajero()(id, 1, b.deps).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorReclamo);
    expect(error).toMatchObject({ codigo: 'CORREO_FALLO' });
    expect(String((error as Error).cause)).toContain('huella del PDF');
    expect(cartas(b)).toHaveLength(1); // no llamó al correo
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: registrado });

    // Con el PDF original, el reintento sale normal (el candado quedó libre) y Resend no duplica.
    b.deps.pdf = pdfReal;
    const { caso } = await mensajero()(id, 1, b.deps);
    expect(caso).toMatchObject({ estado: 'enviado', envio: { pdfSha256: registrado.pdfSha256, correo: { estado: 'hecho', idProveedor: 're_1' } } });
    expect(b.resend.enviados.filter(e => e.clave.startsWith('correo:'))).toHaveLength(1);
  });

  it('si el correo ya estaba hecho, el reintento no llama a Resend para la carta y conserva el seguimiento', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    // Muere en el paso 11: correo hecho, seguimiento guardado, aviso programado pero sin registrar.
    b.fallarGuardar(c => c.estado === 'enviado');
    await expect(mensajero()(id, 1, b.deps)).rejects.toThrow('la función murió');
    const interrumpido = (await b.repo.leer(id))!;
    expect(interrumpido).toMatchObject({
      estado: 'listo_para_aprobar', envio: { correo: { estado: 'hecho', idProveedor: 're_1' } }, seguimiento: { aviso: { estado: 'pendiente' } },
    });
    expect(cartas(b)).toHaveLength(1);

    b.avanzar(600);
    const { caso, pasos } = await mensajero()(id, 1, b.deps);
    expect(cartas(b)).toHaveLength(1); // la carta no se vuelve a enviar
    // El aviso pendiente se reintenta con exactamente los mismos datos: Resend no programa otro.
    expect(avisos(b)).toHaveLength(2);
    expect(avisos(b)[1]).toEqual(avisos(b)[0]);
    expect(b.resend.enviados).toHaveLength(2);
    expect(caso.estado).toBe('enviado');
    expect(caso.envio).toEqual(interrumpido.envio);
    expect(caso.seguimiento).toMatchObject({ programadoPara: interrumpido.seguimiento!.programadoPara, aviso: { estado: 'hecho', idProveedor: 're_2' } });
    expect(pasos.every(p => p.ok)).toBe(true);
  });

  it('muere antes de programar el aviso: el reintento conserva la fecha del seguimiento', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    b.fallarGuardar(c => c.seguimiento !== undefined && c.estado === undefined);
    await expect(mensajero({ segundosSeguimiento: 60 })(id, 1, b.deps)).rejects.toThrow('la función murió');
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: { correo: { estado: 'hecho' } }, seguimiento: null });

    b.avanzar(20);
    const { caso } = await mensajero({ segundosSeguimiento: 60 })(id, 1, b.deps);
    expect(cartas(b)).toHaveLength(1);
    expect(caso.estado).toBe('enviado');
    expect(caso.seguimiento!.programadoPara).toBe(new Date(T0 + 80_000).toISOString());
    expect(caso.envio!.enviadoEn).toBe(new Date(T0).toISOString());
  });

  it('aprobar en cualquier estado posterior devuelve el resultado existente, sin reenviar', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    const aprobar = mensajero({ segundosSeguimiento: 60 });
    const primera = await aprobar(id, 1, b.deps);
    const llamadas = b.resend.llamadas.length;

    expect(await aprobar(id, 1, b.deps)).toEqual(primera);
    // Con otra versión también: ya salió.
    expect((await aprobar(id, 7, b.deps)).caso.estado).toBe('enviado');

    b.avanzar(61);
    expect((await aprobar(id, 1, b.deps)).caso.estado).toBe('toca_seguimiento');
    await b.repo.guardar(id, { estado: 'escalado' });
    const final = await aprobar(id, 1, b.deps);
    expect(final.caso).toMatchObject({ estado: 'escalado', envio: primera.caso.envio });
    expect(final.pasos).toEqual(primera.pasos);

    const otro = await b.casoListo();
    await aprobar(otro.id, 1, b.deps);
    await b.repo.guardar(otro.id, { estado: 'resuelto' });
    expect((await aprobar(otro.id, 1, b.deps)).caso.estado).toBe('resuelto');

    expect(b.resend.llamadas).toHaveLength(llamadas + 2); // solo el envío del segundo caso
  });

  it('cartaVersion distinta → ESTADO_INVALIDO (409), y también si el caso no está listo', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    expect(await codigo(mensajero()(id, 2, b.deps))).toBe('ESTADO_INVALIDO');
    expect(await codigo(mensajero()(id, 0, b.deps))).toBe('ESTADO_INVALIDO');
    expect(await codigo(mensajero()('no-existe', 1, b.deps))).toBe('CASO_NO_EXISTE');

    const recibido = await b.repo.crear({
      persona: PERSONA, pais: 'MX', relatoEscrito: 'Compré una pantalla y dejó de encender.',
      boleta: { mime: 'image/jpeg', bytes: new Uint8Array([1]) }, audio: null,
    });
    expect(await codigo(mensajero()(recibido.id, 1, b.deps))).toBe('ESTADO_INVALIDO');
    await b.repo.iniciarCorrida(recibido.id);
    expect(await codigo(mensajero()(recibido.id, 1, b.deps))).toBe('ESTADO_INVALIDO');

    expect(b.resend.llamadas).toHaveLength(0);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: null });
    expect(await b.repo.tomarCandadoEnvio(id)).toEqual(expect.any(String)); // no quedó tomado
  });

  it('carta inválida → CARTA_NO_VALIDA (422) con problemas, sin enviar ni registrar nada', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    const problemas: ProblemaCarta[] = [
      { tipo: 'dato_incorrecto', detalle: 'El monto de la carta no coincide con el ticket.', fragmento: '$9,999.00', origen: 'codigo' },
    ];
    const vistos: { carta: number | undefined; hoy: string }[] = [];
    const aprobar = mensajero({ validar: (caso, hoy) => { vistos.push({ carta: caso.carta?.version, hoy }); return problemas; } });

    const error = await aprobar(id, 1, b.deps).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorReclamo);
    expect(error).toMatchObject({ codigo: 'CARTA_NO_VALIDA', problemas });
    expect(vistos).toEqual([{ carta: 1, hoy: '2026-12-12' }]);
    expect(b.resend.llamadas).toHaveLength(0);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', envio: null, seguimiento: null });
    const libre = await b.repo.tomarCandadoEnvio(id);
    expect(libre).toEqual(expect.any(String));
    await b.repo.soltarCandadoEnvio(id, libre!);

    // Con una carta que pasa los validadores, se envía.
    expect((await mensajero({ validar: () => [] })(id, 1, b.deps)).caso.estado).toBe('enviado');
  });

  it('Resend falla → CORREO_FALLO (502): el estado no cambia y el reintento usa la misma clave', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    b.resend.fallarProximo('rate_limit_exceeded', 429);
    expect(await codigo(mensajero()(id, 1, b.deps))).toBe('CORREO_FALLO');
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar', seguimiento: null, envio: { correo: { estado: 'fallo', idProveedor: null } } });
    expect(b.resend.enviados).toHaveLength(0);

    const { caso } = await mensajero()(id, 1, b.deps);
    expect(cartas(b).map(l => l.clave)).toEqual([`correo:${id}:v1`, `correo:${id}:v1`]);
    expect(cartas(b)[1]!.mensaje).toEqual(cartas(b)[0]!.mensaje);
    expect(caso).toMatchObject({ estado: 'enviado', envio: { correo: { estado: 'hecho', idProveedor: 're_1' } } });
  });

  it('si el correo de la persona no está permitido: sin copia y sin aviso, pero con seguimiento', async () => {
    const b = crearBanco({ permitidos: [] });
    const { id } = await b.casoListo();
    const { caso, pasos } = await mensajero({ permitidos: [], segundosSeguimiento: 60 })(id, 1, b.deps);

    expect(b.resend.llamadas).toHaveLength(1);
    const carta = b.resend.llamadas[0]!.mensaje;
    expect(carta).toMatchObject({ to: BUZON, replyTo: PERSONA.correo });
    expect(carta).not.toHaveProperty('cc');
    expect(caso).toMatchObject({
      estado: 'enviado', envio: { copiaALaPersona: false },
      seguimiento: { aviso: null, programadoPara: new Date(T0 + 60_000).toISOString() },
    });
    expect(pasos.map(p => p.ok)).toEqual([true, true, true]);
    b.avanzar(61);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'toca_seguimiento' });
  });

  it('si el mensajero cree permitida a la persona pero el servicio de correo no, no sale nada', async () => {
    // La regla vive en un solo lugar (el servicio de correo): una configuración incoherente no la salta.
    const b = crearBanco({ permitidos: [] });
    const { id } = await b.casoListo();
    expect(await codigo(mensajero({ permitidos: [PERSONA.correo] })(id, 1, b.deps))).toBe('DESTINO_NO_PERMITIDO');
    expect(b.resend.llamadas).toHaveLength(0);
    expect(await b.repo.leer(id)).toMatchObject({ estado: 'listo_para_aprobar' });
  });

  it('si falla el aviso no es fatal: queda enviado, con aviso en fallo, y no se reintenta', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    let n = 0;
    b.resend.alEnviar(async () => { n += 1; if (n === 2) b.resend.fallarProximo('validation_error', 422); });
    const { caso, pasos } = await mensajero({ segundosSeguimiento: 60 })(id, 1, b.deps);
    expect(caso).toMatchObject({ estado: 'enviado', envio: { correo: { estado: 'hecho' } }, seguimiento: { aviso: { estado: 'fallo', idProveedor: null } } });
    expect(pasos.map(p => p.ok)).toEqual([true, true, true]);
    await mensajero({ segundosSeguimiento: 60 })(id, 1, b.deps);
    expect(b.resend.llamadas).toHaveLength(2);
  });

  it('canal por formulario o no encontrado: se envía igual al buzón y el canal va solo como texto', async () => {
    const b = crearBanco();
    const listo = await b.casoListo();
    const corrida = await b.repo.crear({
      persona: PERSONA, pais: 'MX', relatoEscrito: 'Compré una pantalla y dejó de encender.',
      boleta: { mime: 'image/jpeg', bytes: new Uint8Array([255, 216]) }, audio: null,
    });
    const inicio = await b.repo.iniciarCorrida(corrida.id);
    if (inicio.resultado !== 'iniciada') throw new Error('debía iniciar');
    const { relato, boleta, hechos, derecho, normas, carta, revision, escalamiento } = listo;
    await b.repo.cerrarCorrida(corrida.id, inicio.runId, {
      estado: 'listo_para_aprobar',
      cambios: {
        relato, boleta, hechos, derecho, normas, carta, revision, escalamiento,
        canal: { ...listo.canal!, tipo: 'no_encontrado', correo: null, urlFormulario: null, verificado: false, origen: 'ninguno' },
      },
    });
    const { caso } = await mensajero()(corrida.id, 1, b.deps);
    expect(caso.envio).toMatchObject({ para: BUZON, canalMostrado: null });
    const enviado = b.resend.enviados[0]!.mensaje;
    expect(enviado.text).toContain('Canal real encontrado: ninguno.');
    expect(enviado.attachments?.map(a => a.filename)).toEqual(['reclamo.pdf', 'ticket.jpg']);
  });

  it('el caso que devuelve cumple el esquema y los invariantes en cada estado', async () => {
    const b = crearBanco();
    const { id } = await b.casoListo();
    const { caso } = await mensajero()(id, 1, b.deps);
    expect(() => Caso.parse(caso)).not.toThrow();
    expect(Object.keys(caso.envio!).sort()).toEqual(Object.keys(casoEjemploEnviado().envio!).sort());
  });
});
