import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Caso, CompletarDatosPeticion, decodificarCaso, Plazo, ResultadoPlazos } from '@/contracts';
import { casoEjemploEnviado, crearContenedorFalso, crearPdfSimple } from '@/fakes';
import { crearMensajero } from '@/services/mensajero';
import { crearServicioPdf } from '@/services/pdf';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { calcularPlazos, type EntradaPlazos } from '@/services/plazos/calcular';
import { NORMAS_TABLA } from '@/services/plazos/normas';
import { crearClasificadorFalso } from '@/fakes/clasificadorFalso';
import { leerEnv, reiniciarEnv } from '@/lib/env';
import { reiniciarContenedor } from '@/lib/container';
import { POST } from '@/app/api/casos/[id]/aprobar/route';
import { crearBanco, BUZON, PERSONA, T0 } from './ayudas';

const fixtures = JSON.parse(readFileSync('tests/fixtures/caso-pre-v2.json', 'utf8')) as Record<string, unknown>;

afterEach(() => { reiniciarContenedor(); reiniciarEnv(); vi.unstubAllEnvs(); });

describe('hallazgos importantes del PR 56', () => {
  it.each(['real', 'falso'] as const)('un congelado de otra versión no sustituye la carta vigente (%s)', async variante => {
    const b = crearBanco();
    const listo = await b.casoListo();
    const viejo = casoEjemploEnviado().envio!;
    await b.repo.guardar(listo.id, { carta: { ...listo.carta!, version: 2 },
      envio: { ...viejo, cartaVersion: 1, pdfBase64: Buffer.from('PDF anterior').toString('base64') } });
    const aprobar = variante === 'real'
      ? crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: 'https://reclamo.example.com' }).aprobarYEnviar
      : crearContenedorFalso({ buzonDemo: BUZON, permitidos: [PERSONA.correo], correoSilencioso: true }).aprobarYEnviar;
    const { caso } = await aprobar(listo.id, 2, b.deps);
    expect(caso).toMatchObject({ estado: 'enviado', carta: { version: 2 }, envio: { cartaVersion: 2, carta: { version: 2 } } });
    expect(Buffer.from(caso.envio!.pdfBase64!, 'base64').toString()).not.toBe('PDF anterior');
    expect(Caso.safeParse(caso).success).toBe(true);
  });

  it.each([crearServicioPdf, crearPdfSimple])('Ver PDF no entrega el PDF de otra versión', async crearPdf => {
    const c = casoEjemploEnviado();
    c.carta = { ...c.carta!, version: 2 };
    c.envio = { ...c.envio!, pdfBase64: Buffer.from('PDF anterior').toString('base64') };
    expect(Buffer.from(await crearPdf().generar(c)).toString()).not.toBe('PDF anterior');
  });

  it('un fallo pre-v2 pasa a pendiente ANTES del proveedor y una caída no causa otro correo a las 26 h', async () => {
    const b = crearBanco();
    const listo = await b.casoListo();
    const previo = decodificarCaso(fixtures.pendiente).envio!;
    await b.repo.guardar(listo.id, { envio: { ...previo, correo: { ...previo.correo, clave: `correo:${listo.id}:v1`, estado: 'fallo' } } });
    let pendienteAntesDelEfecto = false;
    b.resend.alEnviar(async () => {
      const s = (await b.repo.leer(listo.id))!.envio!;
      pendienteAntesDelEfecto = s.correo.estado === 'pendiente' && s.correo.en === new Date(T0).toISOString() && s.pdfBase64 !== null;
    });
    b.fallarGuardar(c => c.envio?.correo.estado === 'hecho');
    const aprobar = crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: 'https://reclamo.example.com' }).aprobarYEnviar;
    await expect(aprobar(listo.id, 1, b.deps)).rejects.toThrow('la función murió');
    expect(pendienteAntesDelEfecto).toBe(true);
    b.avanzar(26 * 3600);
    expect((await aprobar(listo.id, 1, b.deps)).caso.estado).toBe('enviado');
    expect(b.resend.enviados.filter(e => e.clave.startsWith('correo:'))).toHaveLength(1);
  });
});

describe('registros literales anteriores a v2, estructura de 07042c3', () => {
  it.each(['listo', 'pendiente'])('EV-112: POST con solo cartaVersion aprueba el fixture %s', async nombre => {
    vi.stubEnv('USE_FAKES', '1');
    vi.stubEnv('MAINTENANCE', '0');
    const fixture = fixtures[nombre];
    expect(fixture).not.toHaveProperty('tipo');
    expect(fixture).not.toHaveProperty('versionDatos');
    if (nombre === 'pendiente') expect((fixture as { envio: unknown }).envio).not.toHaveProperty('pdfBase64');
    const caso = decodificarCaso(fixture);
    const ahora = () => new Date('2026-12-12T15:03:00.000Z');
    const almacen = crearAlmacenMemoria(ahora);
    await almacen.set(`caso:${caso.id}`, JSON.stringify(fixture), { ex: 86400 });
    const c = crearContenedorFalso({ ahora, buzonDemo: BUZON, permitidos: [PERSONA.correo], correoSilencioso: true });
    c.servicios.casos = crearRepositorioRedis(almacen, { ahora });
    c.servicios.pdf = crearServicioPdf();
    c.aprobarYEnviar = crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: 'https://reclamo.example.com' }).aprobarYEnviar;
    (globalThis as { __reclamoListo?: unknown }).__reclamoListo = c;
    const enviar = vi.spyOn(c.servicios.correo, 'enviar');
    const respuesta = await POST(new Request(`http://localhost:3000/api/casos/${caso.id}/aprobar`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"cartaVersion":1}',
    }), { params: Promise.resolve({ id: caso.id }) });
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({ caso: { tipo: 'defecto', estado: 'enviado', persona: PERSONA } });
    expect(enviar).toHaveBeenCalled();
  });
});

it('Plazo/ResultadoPlazos hacen ida y vuelta con la salida real del núcleo del PR 55', () => {
  const datos = JSON.parse(readFileSync('tests/fixtures/plazos-mx.json', 'utf8')) as {
    entrada: EntradaPlazos; hoy: string; resultado: unknown;
  }[];
  for (const d of datos) {
    const salida = calcularPlazos(d.entrada, d.hoy, { normas: NORMAS_TABLA });
    expect(salida).toEqual(d.resultado);
    expect(ResultadoPlazos.parse(JSON.parse(JSON.stringify(salida)))).toEqual(salida);
  }
  expect(ResultadoPlazos.parse(datos[0]!.resultado).plazos.some(p => p.estado === 'pudo_terminar' && p.base === 'compra')).toBe(true);
  expect(ResultadoPlazos.parse(datos[1]!.resultado).fechasDescartadas).toEqual(['fechaEntrega']);
});

it('menores: clasificador permite CL documental y países aceptan minúsculas/coma final', async () => {
  const c = await crearClasificadorFalso()({ imagen: { mime: 'image/png', bytes: new Uint8Array([1]) }, nombreArchivo: 'boleta-chile.png' });
  expect(c).toMatchObject({ tipo: 'boleta', pais: 'CL', paisOrigen: 'documento' });
  expect(leerEnv({ USE_FAKES: '1', PLAZOS_PAISES: 'mx,cl,' }).PLAZOS_PAISES).toEqual(['MX', 'CL']);
});

it('R5: lectura tolerante de respuestas y plazos anteriores; petición de datos sigue estricta', () => {
  const caso = decodificarCaso({ ...fixtures.listo as object, respuestas: { preguntaFutura: 'desconocida', precioBoleto: 1000 } });
  expect(caso.respuestas).toEqual({ precioBoleto: 1000 });
  expect(CompletarDatosPeticion.safeParse({ versionEsperada: 0, respuestas: { preguntaFutura: 'desconocida' } }).success).toBe(false);
  const entrada = JSON.parse(readFileSync('tests/fixtures/plazos-mx.json', 'utf8'))[0].resultado.plazos[0];
  for (const campo of ['diasHabilesSinFeriados', 'accionDisponible', 'textoFecha', 'pregunta', 'cita', 'fuenteUrl']) delete entrada[campo];
  expect(Plazo.parse(entrada)).toMatchObject({ diasHabilesSinFeriados: false, accionDisponible: false, textoFecha: null, pregunta: null, cita: '', fuenteUrl: null });
});
