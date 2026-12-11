import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ResumenCaso, RespuestaError, type Caso } from '@/contracts';
import { CARTA, PERSONA_EJEMPLO, RELATO_EJEMPLO, casoEjemplo, casoEjemploEnviado, crearContenedorFalso, type ContenedorFalso } from '@/fakes';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { LIMITE_LECTURA_POR_MINUTO, LIMITE_POR_HORA, crearAlmacenMemoria, crearLimiteLectura, crearLimitesRedis, resumenDeCaso } from '@/services';
import { GET, OPTIONS } from '@/app/api/publico/casos/[id]/route';

const BASE = 'http://localhost:3000';
const CAMPOS = ['creadoEn', 'enviadoEn', 'estado', 'estadoTexto', 'id', 'pais', 'producto', 'seguimientoEl', 'tienda', 'url'];
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const pedir = (id: string, cabeceras: Record<string, string> = {}) =>
  GET(new Request(`${BASE}/api/publico/casos/${id}`, { headers: { Origin: 'null', ...cabeceras } }), params(id));

let reloj: Date;
let contenedor: ContenedorFalso;

/** Crea un caso en el repositorio falso y lo lleva al estado pedido, con todos sus datos. */
async function sembrar(cambios: Partial<Caso>): Promise<string> {
  const { casos } = contenedor.servicios;
  const creado = await casos.crear({
    persona: PERSONA_EJEMPLO, pais: 'MX', relatoEscrito: RELATO_EJEMPLO,
    boleta: { mime: 'image/png', bytes: new Uint8Array([1, 2, 3]) }, audio: null,
  });
  const corrida = await casos.iniciarCorrida(creado.id);
  if (corrida.resultado !== 'iniciada') throw new Error('no se pudo iniciar la corrida');
  const { hechos, derecho, normas, canal, carta, escalamiento } = casoEjemplo();
  await casos.cerrarCorrida(creado.id, corrida.runId, {
    estado: 'listo_para_aprobar', cambios: { hechos, derecho, normas, canal, carta, escalamiento },
  });
  if (cambios.estado && cambios.estado !== 'listo_para_aprobar') {
    // resuelto y escalado solo se alcanzan desde enviado.
    if (cambios.estado !== 'enviado') await casos.guardar(creado.id, { ...cambios, estado: 'enviado' });
    await casos.guardar(creado.id, cambios);
  }
  return creado.id;
}

/** Todo lo personal o privado que tiene un caso enviado: nada de esto puede aparecer en la respuesta. */
function privados(caso: Caso): string[] {
  return [
    caso.persona!.nombre, caso.persona!.correo, 'Mariana', 'Torres', 'example.com',
    caso.relatoEscrito ?? '', caso.carta?.asunto ?? '', caso.carta?.bloqueCompra ?? '', caso.carta?.parrafoFalla ?? '', caso.carta?.parrafoPeticion ?? '',
    caso.envio?.para ?? '', caso.envio?.pdfSha256 ?? '', caso.envio?.correo.clave ?? '',
    caso.hechos?.folio ?? '', caso.hechos?.problemaDetalle ?? '', caso.canal?.correo ?? '',
  ].filter(t => typeof t === 'string' && t.length > 3);
}

beforeEach(() => {
  reloj = new Date('2026-12-12T15:00:00.000Z');
  contenedor = crearContenedorFalso({ ahora: () => reloj, pausaMs: () => 1, correoSilencioso: true });
  (globalThis as { __reclamoListo?: unknown }).__reclamoListo = contenedor;
});
afterEach(() => {
  reiniciarContenedor();
  reiniciarEnv();
  delete process.env.MAINTENANCE;
});

describe('GET /api/publico/casos/:id', () => {
  it('devuelve solo los campos de ResumenCaso, aunque el caso tenga nombre, correo, relato y carta', async () => {
    const { envio, seguimiento } = casoEjemploEnviado();
    const id = await sembrar({ estado: 'enviado', envio, seguimiento });
    const completo = (await contenedor.servicios.casos.leer(id))!;
    expect(completo).toMatchObject({ estado: 'enviado', persona: PERSONA_EJEMPLO, carta: { asunto: CARTA.asunto } });

    const r = await pedir(id);
    expect(r.status).toBe(200);
    const texto = await r.text();
    const cuerpo = JSON.parse(texto) as Record<string, unknown>;
    expect(Object.keys(cuerpo).sort()).toEqual(CAMPOS);
    expect(ResumenCaso.strict().parse(cuerpo)).toEqual({
      id, estado: 'enviado', estadoTexto: 'Enviado. Te recordamos revisar el 18 de diciembre', pais: 'MX',
      tienda: completo.hechos!.tienda, producto: completo.hechos!.producto,
      creadoEn: completo.creadoEn, enviadoEn: envio!.enviadoEn, seguimientoEl: seguimiento!.programadoPara,
      url: `${BASE}/caso/${id}`,
    });
    const secretos = privados(completo);
    expect(secretos.length).toBeGreaterThan(8);
    for (const secreto of secretos) expect(texto).not.toContain(secreto);
    expect(texto).not.toMatch(/@/);
  });

  it('en ningún estado se filtra un dato personal', async () => {
    const enviado = casoEjemploEnviado();
    const variantes: Partial<Caso>[] = [
      { estado: 'listo_para_aprobar' },
      { estado: 'enviado', envio: enviado.envio, seguimiento: enviado.seguimiento },
      { estado: 'resuelto', envio: enviado.envio, seguimiento: { ...enviado.seguimiento!, respuesta: 'resuelto', respondidoEn: reloj.toISOString() } },
      { estado: 'escalado', envio: enviado.envio, seguimiento: { ...enviado.seguimiento!, respuesta: 'sin_respuesta', respondidoEn: reloj.toISOString() } },
    ];
    for (const cambios of variantes) {
      const id = await sembrar(cambios);
      const completo = (await contenedor.servicios.casos.leer(id))!;
      const texto = await (await pedir(id)).text();
      expect(Object.keys(JSON.parse(texto) as object).sort()).toEqual(CAMPOS);
      for (const secreto of privados(completo)) expect(texto).not.toContain(secreto);
      expect(JSON.parse(texto)).toMatchObject({ estado: cambios.estado });
    }
  });

  it('un caso recién creado: sin tienda ni producto todavía', async () => {
    const creado = await contenedor.servicios.casos.crear({
      persona: PERSONA_EJEMPLO, pais: 'MX', relatoEscrito: RELATO_EJEMPLO,
      boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null,
    });
    const cuerpo = ResumenCaso.parse(await (await pedir(creado.id)).json());
    expect(cuerpo).toMatchObject({ estado: creado.estado, tienda: null, producto: null, enviadoEn: null, seguimientoEl: null });
  });

  it('aplica la transición perezosa a toca_seguimiento al llegar la fecha', async () => {
    const { envio, seguimiento } = casoEjemploEnviado();
    const id = await sembrar({ estado: 'enviado', envio, seguimiento });
    expect(ResumenCaso.parse(await (await pedir(id)).json()).estado).toBe('enviado');
    reloj = new Date(Date.parse(seguimiento!.programadoPara) + 1000);
    expect(ResumenCaso.parse(await (await pedir(id)).json())).toMatchObject({
      estado: 'toca_seguimiento', estadoTexto: 'Toca revisar: ¿te respondieron?',
    });
    expect(await contenedor.servicios.casos.leer(id)).toMatchObject({ estado: 'toca_seguimiento' });
  });

  it('CORS abierto en la respuesta, en los errores y en OPTIONS; sin credenciales', async () => {
    const id = await sembrar({ estado: 'listo_para_aprobar' });
    const ok = await pedir(id);
    expect(ok.headers.get('access-control-allow-origin')).toBe('*');
    expect(ok.headers.get('access-control-allow-credentials')).toBeNull();
    expect(ok.headers.get('set-cookie')).toBeNull();
    expect(ok.headers.get('cache-control')).toBe('no-store');

    const previa = OPTIONS();
    expect(previa.status).toBe(204);
    expect(previa.headers.get('access-control-allow-origin')).toBe('*');
    expect(previa.headers.get('access-control-allow-methods')).toContain('GET');

    const falta = await pedir('no-existe');
    expect(falta.status).toBe(404);
    expect(falta.headers.get('access-control-allow-origin')).toBe('*');
    expect(RespuestaError.parse(await falta.json()).error.codigo).toBe('CASO_NO_EXISTE');
  });

  it('es una lectura: sigue respondiendo con MAINTENANCE=1', async () => {
    const id = await sembrar({ estado: 'listo_para_aprobar' });
    process.env.MAINTENANCE = '1';
    expect((await pedir(id)).status).toBe(200);
  });
});

describe('resumen y límite de la lectura pública', () => {
  it('resumenDeCaso no copia nada del caso fuera de su lista', () => {
    const caso = casoEjemploEnviado();
    const resumen = resumenDeCaso(caso, 'https://reclamolisto.test/');
    expect(Object.keys(resumen).sort()).toEqual(CAMPOS);
    expect(resumen.url).toBe(`https://reclamolisto.test/caso/${caso.id}`);
    const texto = JSON.stringify(resumen);
    for (const secreto of privados(caso)) expect(texto).not.toContain(secreto);
  });

  it('límite propio por IP y por minuto, sin tocar los contadores de crear', async () => {
    let ms = Date.parse('2026-12-12T15:10:05.000Z');
    const ahora = () => new Date(ms);
    const almacen = crearAlmacenMemoria(ahora);
    const permitir = crearLimiteLectura(almacen, { ahora });
    const resultados: boolean[] = [];
    for (let i = 0; i < LIMITE_LECTURA_POR_MINUTO + 2; i += 1) resultados.push(await permitir('201.0.0.1'));
    expect(resultados.filter(Boolean)).toHaveLength(LIMITE_LECTURA_POR_MINUTO);
    expect(resultados.at(-1)).toBe(false);
    expect(await permitir('201.0.0.2')).toBe(true); // otra IP
    expect(almacen.claves().sort()).toEqual(['limite:publico:ip:201.0.0.1:2026-12-12T15:10', 'limite:publico:ip:201.0.0.2:2026-12-12T15:10']);
    expect(almacen.restante('limite:publico:ip:201.0.0.1:2026-12-12T15:10')).toBe(60_000);

    // Agotar la lectura no gasta las creaciones de esa IP.
    const limites = crearLimitesRedis(almacen, { limiteDiario: 150, ahora });
    for (let i = 0; i < LIMITE_POR_HORA.crear; i += 1) expect(await limites.permitir('201.0.0.1', 'crear')).toBe(true);

    ms += 60_000; // al minuto siguiente vuelve a pasar
    expect(await permitir('201.0.0.1')).toBe(true);
  });
});
