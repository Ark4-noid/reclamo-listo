import { describe, expect, it, vi } from 'vitest';
import {
  ContactoSuscripcionPeticion, CompletarDatosPeticion, decodificarCaso, decodificarSuscripcion,
  EditarCartaPeticion, ResumenSuscripcion, Suscripcion, httpDeError,
} from '@/contracts';
import {
  casoEjemplo, crearContenedorFalso, crearOrquestadorSuscripcionFalso, crearRepositorioSuscripcionesMemoria,
  suscripcionEjemplo, suscripcionEjemploPreparada,
} from '@/fakes';
import { accionesCorreoActivas, avisosPlazosActivos, ErrorDeEntorno, leerEnv, misEnlacesActivos } from '@/lib/env';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearRepositorioSuscripciones } from '@/services/suscripciones/repositorio';
import { crearMensajero } from '@/services/mensajero';
import { crearBanco, BUZON, PERSONA } from '../servicios/ayudas';
import { cargarPanel } from '../panel/apoyo/cargar';

const ahora = () => new Date('2026-12-12T15:00:00.000Z');

describe('revisión v2: lectura, contacto y envío compatible', () => {
  it('EV-112: lee y muta un registro anterior a v2 sin tipo ni campos nuevos', async () => {
    const almacen = crearAlmacenMemoria(ahora);
    const { tipo, plazos, clasificacion, vuelo, cobro, ...viejo } = casoEjemplo();
    void tipo; void plazos; void clasificacion; void vuelo; void cobro;
    await almacen.set(`caso:${viejo.id}`, JSON.stringify(viejo), { ex: 86400 });
    const repo = crearRepositorioRedis(almacen, { ahora });
    expect(await repo.leer(viejo.id)).toMatchObject({ tipo: 'defecto', plazos: [], clasificacion: null });
    expect(await repo.guardar(viejo.id, { relatoEscrito: 'Texto guardado después del despliegue.' })).toMatchObject({ persona: PERSONA, pais: 'MX', tipo: 'defecto' });
    const c = crearContenedorFalso({ ahora, buzonDemo: BUZON, permitidos: [PERSONA.correo], correoSilencioso: true });
    c.servicios.casos = repo;
    const aprobar = crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: 'https://reclamo.example.com' }).aprobarYEnviar;
    expect((await aprobar(viejo.id, 1, c.servicios)).caso.estado).toBe('enviado');
  });

  it('los decodificadores tratan los campos anulables ausentes igual que null', () => {
    const c = { ...casoEjemplo(), estado: 'recibido' };
    const { persona, pais, boleta, ...sinDatos } = c;
    void persona; void pais; void boleta;
    expect(decodificarCaso(JSON.stringify(sinDatos))).toMatchObject({ persona: null, pais: null, boleta: null });
    const s = { ...suscripcionEjemplo(), estado: 'recibido' };
    const { persona: contacto, solicitud, ...sinContacto } = s;
    void contacto; void solicitud;
    expect(decodificarSuscripcion(sinContacto)).toMatchObject({ persona: null, solicitud: null });
  });

  it('una suscripción anterior se lee y muta por el decodificador', async () => {
    const almacen = crearAlmacenMemoria(ahora);
    const viejo = suscripcionEjemplo();
    await almacen.set(`sus:${viejo.id}`, JSON.stringify(viejo), { ex: 86400 });
    const repo = crearRepositorioSuscripciones(almacen, { ahora });
    expect(await repo.leer(viejo.id)).toMatchObject({ persona: viejo.persona, estado: 'vigilando' });
    expect(await repo.guardar(viejo.id, { fechaCobroManual: '2026-12-20' })).toMatchObject({ persona: viejo.persona, fechaCobroManual: '2026-12-20' });
  });

  it('EV-113/114: exige contacto y congela identidad, versión y PDF antes del efecto', async () => {
    const b = crearBanco();
    const listo = await b.casoListo();
    await b.repo.guardar(listo.id, { persona: null });
    const aprobar = crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: 'https://reclamo.example.com' }).aprobarYEnviar;
    await expect(aprobar(listo.id, 1, b.deps)).rejects.toMatchObject({ codigo: 'FALTA_PERSONA' });
    expect(b.resend.llamadas).toHaveLength(0);
    expect(httpDeError('FALTA_PERSONA')).toBe(422);

    b.fallarGuardar(c => c.envio?.correo.estado === 'hecho');
    await expect(aprobar(listo.id, 1, b.deps, PERSONA)).rejects.toThrow('la función murió');
    const congelado = (await b.repo.leer(listo.id))!.envio!;
    expect(congelado).toMatchObject({ persona: PERSONA, cartaVersion: 1, carta: listo.carta });
    expect(congelado.pdfBase64).not.toBeNull();

    const otra = { nombre: 'Otra Persona', correo: 'otra@example.com' };
    await b.repo.guardar(listo.id, { persona: otra });
    b.deps.pdf = { generar: vi.fn(async () => { throw new Error('No debe regenerar el PDF'); }) };
    const resultado = await aprobar(listo.id, 1, b.deps, otra);
    expect(resultado.caso.persona).toEqual(PERSONA);
    const cartas = b.resend.enviados.filter(e => e.clave.startsWith('correo:'));
    expect(cartas).toHaveLength(1);
    expect(Buffer.from(cartas[0]!.mensaje.attachments![0]!.content).toString('base64')).toBe(congelado.pdfBase64);
    expect(cartas[0]!.mensaje.replyTo).toBe(PERSONA.correo);
    expect(JSON.stringify(b.resend.enviados)).not.toContain(otra.correo);
    expect(b.deps.pdf.generar).not.toHaveBeenCalled();
  });

  it('R6: el panel de Deska acepta país null y plazos_guardados sin cambios', async () => {
    const panel = await cargarPanel();
    expect(panel.leerResumen({ estado: 'plazos_guardados', estadoTexto: 'Plazos guardados', pais: null, tienda: 'Tienda Centro', producto: null }))
      .toEqual({ estado: 'plazos_guardados', estadoTexto: 'Plazos guardados', tienda: 'Tienda Centro', producto: null });
  });

  it('R6: el resumen de suscripción es una lista cerrada de campos públicos', () => {
    const resumen = { id: 'x'.repeat(21), tipo: 'suscripcion', servicio: 'Cine Demo', estado: 'preparada',
      estadoTexto: 'Falta tu contacto', fechaCobro: '2026-12-19', montoTexto: '$149.00 MXN', actualizadoEn: ahora().toISOString() };
    expect(ResumenSuscripcion.safeParse(resumen).success).toBe(true);
    for (const campo of ['persona', 'correo', 'relato', 'carta', 'movimientos', 'reservacion', 'token']) {
      expect(ResumenSuscripcion.safeParse({ ...resumen, [campo]: 'privado' }).success).toBe(false);
    }
  });

  it.each(['memoria', 'redis'] as const)('EV-115: preparada sin destinatario, aviso ni identidad inventada (%s)', async variante => {
    const repo = variante === 'memoria' ? crearRepositorioSuscripcionesMemoria({ ahora }) : crearRepositorioSuscripciones(crearAlmacenMemoria(ahora), { ahora });
    const s = await repo.crear({ persona: null, captura: { mime: 'image/png', bytes: new Uint8Array([1]) } });
    const corrida = await repo.iniciarCorrida(s.id);
    if (corrida.resultado !== 'iniciada') throw new Error('No inició');
    const enviar = vi.fn(async () => ({ id: 'correo' }));
    await crearOrquestadorSuscripcionFalso({ pausaMs: () => 0 })(s.id, corrida.runId, {
      suscripciones: repo, ahora, correo: { enviar, cancelar: async () => undefined }, limites: { permitir: async () => true },
    }, {});
    expect(await repo.leer(s.id)).toMatchObject({ estado: 'preparada', persona: null, aviso: null, solicitud: { correoContacto: null } });
    expect(enviar).not.toHaveBeenCalled();
    expect((await repo.iniciarCorrida(s.id)).resultado).toBe('ya_lista');
    expect(Suscripcion.safeParse(suscripcionEjemploPreparada()).success).toBe(true);
    expect(ContactoSuscripcionPeticion.safeParse(PERSONA).success).toBe(true);
  });

  it('R17: versiones y respuestas tienen contratos separados del reintento', () => {
    expect(CompletarDatosPeticion.parse({ respuestas: { pais: 'MX', precioBoleto: 1749 }, versionEsperada: 0 }).respuestas.precioBoleto).toBe(1749);
    expect(EditarCartaPeticion.parse({ hechos: 'El producto falló.', peticion: 'Solicito cambio.', cartaVersion: 1 }).cartaVersion).toBe(1);
  });

  it.each(['memoria', 'redis'] as const)('R7: preparada y su captura dejan de estar disponibles a las 24 h (%s)', async variante => {
    let ms = ahora().getTime();
    const reloj = () => new Date(ms);
    const repo = variante === 'memoria' ? crearRepositorioSuscripcionesMemoria({ ahora: reloj }) : crearRepositorioSuscripciones(crearAlmacenMemoria(reloj), { ahora: reloj });
    const s = await repo.crear({ persona: null, captura: { mime: 'image/png', bytes: new Uint8Array([1]) } });
    const inicio = await repo.iniciarCorrida(s.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    const ejemplo = suscripcionEjemploPreparada();
    await repo.cerrarCorrida(s.id, inicio.runId, { estado: 'preparada', cambios: {
      lectura: ejemplo.lectura, datos: ejemplo.datos, canal: ejemplo.canal, solicitud: ejemplo.solicitud,
    } });
    ms += 86_400_000;
    expect(await repo.leer(s.id)).toBeNull();
    expect(await repo.leerCaptura(s.id)).toBeNull();
  });
});

describe('R9: capacidades y países por configuración', () => {
  it.each(['ACTION_TOKEN_SECRET', 'CORREO_PEPPER', 'CRON_SECRET'] as const)('%s ausente apaga la capacidad; corto rechaza arranque', variable => {
    const comprobar = { ACTION_TOKEN_SECRET: accionesCorreoActivas, CORREO_PEPPER: misEnlacesActivos, CRON_SECRET: avisosPlazosActivos }[variable];
    expect(comprobar({})).toBe(false);
    expect(() => leerEnv({ USE_FAKES: '1', [variable]: 'corto' })).toThrow(ErrorDeEntorno);
    expect(comprobar({ [variable]: 'x'.repeat(32) })).toBe(true);
    expect(leerEnv({ USE_FAKES: '1', [variable]: 'x'.repeat(32) })[variable]).toHaveLength(32);
  });

  it('países independientes, MX por defecto y rechazo de países desconocidos', () => {
    const e = leerEnv({ USE_FAKES: '1', PLAZOS_PAISES: 'MX,CL', COBROS_PAISES: 'MX', PAISES_HABILITADOS: 'MX,CL' });
    expect(e.PLAZOS_PAISES).toEqual(['MX', 'CL']);
    expect(e.COBROS_PAISES).toEqual(['MX']);
    expect(leerEnv({ USE_FAKES: '1' }).PAISES_HABILITADOS).toEqual(['MX']);
    expect(() => leerEnv({ USE_FAKES: '1', PLAZOS_PAISES: 'US' })).toThrow(ErrorDeEntorno);
  });
});
