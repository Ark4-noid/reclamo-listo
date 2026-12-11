import { beforeAll, describe, expect, it } from 'vitest';
import { cargarPanel, type LogicaPanel, type Pedir } from './apoyo/cargar';

// Ids inventados, con la forma de los reales (21 caracteres).
const ID = 'V1StGXR8_Z5jdHi6B-myT';
const OTRO = 'aaaaaaaaaaaaaaaaaaaaa';

const RESUMEN = {
  id: ID,
  estado: 'enviado',
  estadoTexto: 'Enviado. Te recordamos revisar el 18 de diciembre',
  pais: 'MX',
  tienda: 'Coppel',
  producto: 'Pantalla 55"',
  creadoEn: '2026-12-11T15:00:00.000Z',
  enviadoEn: '2026-12-11T15:03:00.000Z',
  seguimientoEl: '2026-12-18T15:03:00.000Z',
  url: `https://reclamo-listo-omega.vercel.app/caso/${ID}`,
};

function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });
}

let panel: LogicaPanel;
beforeAll(async () => {
  panel = await cargarPanel();
});

describe('extraerId', () => {
  it('saca el id del enlace que copia la pantalla «Enviado»', () => {
    expect(panel.extraerId(`https://reclamo-listo-omega.vercel.app/caso/${ID}`)).toBe(ID);
  });

  it('acepta espacios, barra final, parámetros y el enlace sin https', () => {
    expect(panel.extraerId(`  https://reclamo-listo-omega.vercel.app/caso/${ID}/  `)).toBe(ID);
    expect(panel.extraerId(`https://reclamo-listo-omega.vercel.app/caso/${ID}?x=1#y`)).toBe(ID);
    expect(panel.extraerId(`reclamo-listo-omega.vercel.app/caso/${ID}`)).toBe(ID);
  });

  it('acepta el id solo', () => {
    expect(panel.extraerId(ID)).toBe(ID);
  });

  it('rechaza enlaces con forma de caso que no son de Reclamo Listo', () => {
    for (const texto of [
      `https://evil.example/caso/${ID}`,
      `https://reclamo-listo-omega.vercel.app.evil.example/caso/${ID}`,
      `https://usuario@reclamo-listo-omega.vercel.app/caso/${ID}`,
      `https://usuario:clave@reclamo-listo-omega.vercel.app/caso/${ID}`,
      `https://reclamo-listo-omega.vercel.app@evil.example/caso/${ID}`,
      `usuario@reclamo-listo-omega.vercel.app/caso/${ID}`,
      `evil.example/caso/${ID}`,
      `http://reclamo-listo-omega.vercel.app/caso/${ID}`,
      `https://reclamo-listo-omega.vercel.app:8443/caso/${ID}`,
      `https://otro.reclamo-listo-omega.vercel.app/caso/${ID}`,
      `ftp://reclamo-listo-omega.vercel.app/caso/${ID}`,
    ]) {
      expect(panel.extraerId(texto), texto).toBeNull();
    }
  });

  it('acepta el host en mayúsculas y el puerto por defecto', () => {
    expect(panel.extraerId(`HTTPS://Reclamo-Listo-Omega.Vercel.App:443/caso/${ID}`)).toBe(ID);
  });

  it('rechaza lo que no es un enlace de caso', () => {
    for (const texto of [
      '',
      'hola',
      'https://reclamo-listo-omega.vercel.app/',
      'https://reclamo-listo-omega.vercel.app/caso/',
      'https://reclamo-listo-omega.vercel.app/caso/corto',
      `https://reclamo-listo-omega.vercel.app/api/casos/${ID}`,
      `https://reclamo-listo-omega.vercel.app/caso/${ID}/pdf`,
      `https://reclamo-listo-omega.vercel.app/caso/${ID}x`,
      'https://reclamo-listo-omega.vercel.app/caso/%E0%A4%A',
      `javascript:alert('${ID}')`,
    ]) {
      expect(panel.extraerId(texto), texto).toBeNull();
    }
    expect(panel.extraerId(null)).toBeNull();
    expect(panel.extraerId(42)).toBeNull();
  });
});

describe('normalizarLista', () => {
  it('deja solo ids válidos y sin repetir', () => {
    expect(panel.normalizarLista([ID, 'malo', 7, null, ID, OTRO])).toEqual([ID, OTRO]);
  });

  it('devuelve una lista vacía si lo guardado no es una lista', () => {
    for (const valor of [null, undefined, 'x', { casos: [ID] }, 3]) {
      expect(panel.normalizarLista(valor)).toEqual([]);
    }
  });

  it('no pasa del máximo', () => {
    const muchos = Array.from({ length: 40 }, (_, i) => String(i).padStart(21, 'a'));
    expect(panel.normalizarLista(muchos)).toHaveLength(panel.MAX_CASOS);
  });
});

describe('leerResumen', () => {
  it('conserva solo lo que el panel muestra', () => {
    const leido = panel.leerResumen({ ...RESUMEN, correo: 'no-debe-quedar', carta: 'tampoco' });
    expect(leido).toEqual({
      estado: 'enviado',
      estadoTexto: 'Enviado. Te recordamos revisar el 18 de diciembre',
      tienda: 'Coppel',
      producto: 'Pantalla 55"',
    });
  });

  it('acepta tienda y producto nulos', () => {
    expect(panel.leerResumen({ ...RESUMEN, tienda: null, producto: null })).toMatchObject({ tienda: null, producto: null });
  });

  it('rechaza respuestas con otra forma', () => {
    for (const valor of [null, 'x', [], {}, { estado: 'enviado' }, { estado: 3, estadoTexto: 'x' }, { estado: 'enviado', estadoTexto: '  ' }]) {
      expect(panel.leerResumen(valor)).toBeNull();
    }
  });
});

describe('consultar', () => {
  it('pide la ruta pública del host de producción, sin credenciales', async () => {
    const llamadas: { url: string; credentials: string; method: string }[] = [];
    const pedir: Pedir = async (url, opciones) => {
      llamadas.push({ url, credentials: opciones.credentials, method: opciones.method });
      return json(RESUMEN);
    };
    const resultado = await panel.consultar(ID, pedir);
    expect(resultado).toMatchObject({ tipo: 'ok', resumen: { estado: 'enviado', tienda: 'Coppel' } });
    expect(llamadas).toEqual([
      { url: `https://reclamo-listo-omega.vercel.app/api/publico/casos/${ID}`, credentials: 'omit', method: 'GET' },
    ]);
  });

  it('un 404 con CASO_NO_EXISTE es un caso que ya no existe', async () => {
    const pedir: Pedir = async () => json({ error: { codigo: 'CASO_NO_EXISTE', mensaje: 'No encontramos este reclamo.' } }, 404);
    expect(await panel.consultar(ID, pedir)).toEqual({ tipo: 'no_existe' });
  });

  it('un 404 sin ese código (ruta sin desplegar) es una falla de conexión', async () => {
    const html: Pedir = async () => new Response('<html>404</html>', { status: 404 });
    const otro: Pedir = async () => json({ error: { codigo: 'OTRA_COSA', mensaje: '' } }, 404);
    expect(await panel.consultar(ID, html)).toEqual({ tipo: 'sin_conexion' });
    expect(await panel.consultar(ID, otro)).toEqual({ tipo: 'sin_conexion' });
  });

  it('errores del servidor, respuestas rotas y fallas de red son «sin conexión»', async () => {
    const quinientos: Pedir = async () => json({ error: { codigo: 'ERROR_INTERNO', mensaje: '' } }, 500);
    const roto: Pedir = async () => new Response('no es json', { status: 200 });
    const otraForma: Pedir = async () => json({ hola: 1 });
    const caida: Pedir = async () => {
      throw new TypeError('Failed to fetch');
    };
    for (const pedir of [quinientos, roto, otraForma, caida]) {
      expect(await panel.consultar(ID, pedir)).toEqual({ tipo: 'sin_conexion' });
    }
  });

  it('corta la espera si el servidor no responde', async () => {
    const lento: Pedir = (_url, opciones) =>
      new Promise((_resolver, rechazar) => {
        opciones.signal.addEventListener('abort', () => rechazar(new DOMException('cortado', 'AbortError')));
      });
    expect(await panel.consultar(ID, lento, 20)).toEqual({ tipo: 'sin_conexion' });
  });
});

describe('fila de un caso', () => {
  const resumen = { estado: 'enviado', estadoTexto: 'Enviado. Te recordamos revisar el 18 de diciembre', tienda: 'Coppel', producto: 'Pantalla 55"' };

  it('el título es «producto — tienda», con lo que haya', () => {
    expect(panel.titulo(resumen)).toBe('Pantalla 55" — Coppel');
    expect(panel.titulo({ ...resumen, producto: null })).toBe('Coppel');
    expect(panel.titulo({ ...resumen, tienda: null })).toBe('Pantalla 55"');
    expect(panel.titulo({ ...resumen, tienda: null, producto: null })).toBe(panel.TEXTOS.sinNombre);
  });

  it('cada estado del contrato tiene su punto de color', () => {
    expect(panel.tono('recibido')).toBe('neutro');
    expect(panel.tono('procesando')).toBe('neutro');
    expect(panel.tono('listo_para_aprobar')).toBe('accion');
    expect(panel.tono('enviado')).toBe('curso');
    expect(panel.tono('toca_seguimiento')).toBe('accion');
    expect(panel.tono('resuelto')).toBe('ok');
    expect(panel.tono('escalado')).toBe('curso');
    expect(panel.tono('error')).toBe('error');
    // R6 (docs/spec/v2/10-cambios-de-revision.md): solo plazos guardados, nada pendiente.
    expect(panel.tono('plazos_guardados')).toBe('curso');
  });

  it('R6: un caso con pais null y estado plazos_guardados se muestra con su texto', () => {
    const leido = panel.leerResumen({ ...RESUMEN, pais: null, estado: 'plazos_guardados', estadoTexto: 'Plazos guardados' });
    expect(leido).not.toBeNull();
    expect(panel.vistaFila({ tipo: 'ok', resumen: leido! }, false)).toMatchObject({ texto: 'Plazos guardados', tono: 'curso', espera: false });
  });

  it('un estado desconocido se pinta neutro, sin romper', () => {
    expect(panel.tono('estado_nuevo')).toBe('neutro');
    expect(panel.tono('constructor')).toBe('neutro');
  });

  it('con datos: título, texto del estado y punto', () => {
    expect(panel.vistaFila({ tipo: 'ok', resumen }, false)).toEqual({
      titulo: 'Pantalla 55" — Coppel',
      texto: 'Enviado. Te recordamos revisar el 18 de diciembre',
      tono: 'curso',
      espera: false,
      quitarDestacado: false,
    });
  });

  it('conserva lo último que se supo mientras se vuelve a consultar', () => {
    expect(panel.vistaFila({ tipo: 'ok', resumen }, true)).toMatchObject({ texto: resumen.estadoTexto, espera: false });
  });

  it('cargando: todavía sin datos', () => {
    expect(panel.vistaFila(undefined, true)).toMatchObject({ texto: panel.TEXTOS.filaConsultando, espera: true, tono: 'neutro' });
  });

  it('sin conexión y sin datos previos', () => {
    expect(panel.vistaFila(undefined, false)).toMatchObject({ texto: panel.TEXTOS.filaSinDatos, espera: false });
  });

  it('caso que ya no existe: ofrece quitarlo', () => {
    expect(panel.vistaFila({ tipo: 'no_existe' }, false)).toMatchObject({
      titulo: panel.TEXTOS.filaNoExiste,
      tono: 'error',
      quitarDestacado: true,
    });
  });
});

describe('revisarEnlace', () => {
  it('acepta un enlace nuevo', () => {
    expect(panel.revisarEnlace(`https://reclamo-listo-omega.vercel.app/caso/${ID}`, [OTRO])).toEqual({ ok: true, id: ID });
  });

  it('explica por qué no', () => {
    expect(panel.revisarEnlace('hola', [])).toEqual({ ok: false, mensaje: panel.TEXTOS.enlaceInvalido });
    expect(panel.revisarEnlace(ID, [ID])).toEqual({ ok: false, mensaje: panel.TEXTOS.repetido });
    const llena = Array.from({ length: panel.MAX_CASOS }, (_, i) => String(i).padStart(21, 'b'));
    expect(panel.revisarEnlace(ID, llena)).toEqual({ ok: false, mensaje: panel.TEXTOS.listaLlena });
  });
});

describe('textos de la spec', () => {
  it('usa las frases exactas de 09-panel-deska.md', () => {
    expect(panel.TEXTOS.vacio).toBe('Pega aquí el enlace de tu reclamo');
    expect(panel.TEXTOS.sinConexion).toBe('No pudimos consultar. Reintentaremos.');
    expect(panel.REFRESCO_MS).toBe(60_000);
    expect(panel.CLAVE_CASOS).toBe('casos');
  });
});
