import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `after()` solo funciona dentro de una petición de Next: aquí la tarea queda en cola y corre cuando la
// prueba la suelta, igual que en Next (después de entregar la respuesta).
const enSegundoPlano: (() => Promise<unknown>)[] = [];
vi.mock('next/server', () => ({
  after: (tarea: () => Promise<unknown>) => { enSegundoPlano.push(tarea); },
}));

import { PERSONA_EJEMPLO, RELATO_EJEMPLO, crearContenedorFalso, crearRepositorioMemoria } from '@/fakes';
import { crearCorreoConsola, type CorreoFalso } from '@/fakes/serviciosFalsos';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { correoEnlaces } from '@/services/misEnlaces/correoEnlaces';
import { claveIndice, huellaCorreo, normalizarCorreo } from '@/services/misEnlaces/huella';
import { crearRepositorioIndiceCorreo } from '@/services/indiceCorreo';
import { crearIndiceSobreMemoria, leerMiembro, type IndicePersonas } from '@/services/misEnlaces/indice';
import { ipDePlataforma } from '@/services/misEnlaces/ip';
import { lectorCasos } from '@/services/misEnlaces/lectores';
import { indiceCorreoMemoria, reiniciarMisEnlaces } from '@/services/misEnlaces/servicio';
import {
  LIMITE_ENLACES_POR_IP, MAXIMO_ENLACES, PRESUPUESTO_GLOBAL_POR_HORA, procesarSolicitudEnlaces,
  type DepsMisEnlaces, type RegistroIndexado,
} from '@/services/misEnlaces/solicitar';
import { POST } from '@/app/api/mis-enlaces/route';

const PEPPER = 'pepper-de-prueba-con-mas-de-32-caracteres';
const CORREO = 'mariana@example.com';
const DIA = 86_400_000;
const BUZON = 'buzon-demo@reclamolisto.test';

let reloj: Date;
let correo: CorreoFalso;
let almacen: ReturnType<typeof crearAlmacenMemoria>;
let indice: IndicePersonas;
let registros: Map<string, RegistroIndexado>;

const registro = (id: string, o: Partial<RegistroIndexado> = {}): RegistroIndexado => ({
  correo: CORREO, titulo: `Tienda ${id}`, tipoTexto: 'Reclamo', estadoTexto: 'Enviado',
  url: `http://localhost:3000/caso/${id}`, creadoEn: reloj.toISOString(), ...o,
});
const lector = async (id: string) => registros.get(id) ?? null;

function deps(cambios: Partial<DepsMisEnlaces> = {}): DepsMisEnlaces {
  return {
    pepper: PEPPER, almacen, indice,
    lectores: { caso: lector, suscripcion: lector, plazos: lector },
    correo, permitido: c => [BUZON, CORREO, 'otra@example.com'].includes(normalizarCorreo(c)),
    demostracion: true, ahora: () => reloj, ...cambios,
  };
}

/** Siembra un caso en los registros y en el índice, con el alta real del integrador. */
async function sembrar(tipo: 'caso' | 'suscripcion' | 'plazos', id: string, venceEnMs: number, o: Partial<RegistroIndexado> = {}) {
  registros.set(id, registro(id, o));
  await crearRepositorioIndiceCorreo(almacen, { pepper: PEPPER, ahora: () => reloj })
    .registrar({ tipo, id, correo: o.correo ?? CORREO, venceEn: new Date(venceEnMs).toISOString() });
}

const id = (n: number) => `caso_prueba_${String(n).padStart(12, '0')}`;

beforeEach(() => {
  reloj = new Date('2026-12-12T15:00:00.000Z');
  correo = crearCorreoConsola({ buzonDemo: BUZON, permitidos: [CORREO, 'otra@example.com'], silencioso: true });
  almacen = crearAlmacenMemoria(() => reloj);
  indice = crearIndiceSobreMemoria(almacen);
  registros = new Map();
});

describe('huella e índice (R4, EV-47)', () => {
  it('la huella no depende de mayúsculas ni espacios y no contiene el correo', () => {
    expect(huellaCorreo(' Mariana@Example.COM ', PEPPER)).toBe(huellaCorreo(CORREO, PEPPER));
    expect(huellaCorreo(CORREO, PEPPER)).toMatch(/^[0-9a-f]{64}$/);
    expect(huellaCorreo(CORREO, PEPPER)).not.toBe(huellaCorreo(CORREO, `${PEPPER}x`));
  });

  it('ninguna clave contiene un correo legible tras una solicitud completa', async () => {
    await sembrar('caso', id(1), reloj.getTime() + DIA);
    expect(await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: '1.2.3.4' })).toBe('enviado');
    const claves = almacen.claves();
    expect(claves.length).toBeGreaterThan(3);
    for (const clave of claves) {
      expect(clave).not.toMatch(/@|mariana|example/i);
    }
    expect(claves).toContain(claveIndice(huellaCorreo(CORREO, PEPPER)));
  });

  it('los miembros mal formados se ignoran', () => {
    expect(leerMiembro('caso:abc', 1)).toEqual({ tipo: 'caso', id: 'abc', venceEn: 1 });
    expect(leerMiembro('otro:abc', 1)).toBeNull();
    expect(leerMiembro('caso:', 1)).toBeNull();
    expect(leerMiembro('caso:a b', 1)).toBeNull();
  });
});

describe('procesarSolicitudEnlaces', () => {
  it('EV-45: dos casos, un solo correo con los dos enlaces', async () => {
    await sembrar('caso', id(1), reloj.getTime() + 10 * DIA, { titulo: 'Tienda Centro' });
    await sembrar('caso', id(2), reloj.getTime() + 12 * DIA, { titulo: 'Mueblería Norte' });
    expect(await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: '1.2.3.4' })).toBe('enviado');
    expect(correo.enviados).toHaveLength(1);
    const [m] = correo.enviados;
    expect(m!.para).toBe(CORREO);
    expect(m!.asunto).toBe('Tus enlaces de Reclamo Listo');
    expect(m!.texto).toContain(`/caso/${id(1)}`);
    expect(m!.texto).toContain(`/caso/${id(2)}`);
    expect(m!.html).toContain('buzón de prueba');
  });

  it('sin casos no envía nada', async () => {
    expect(await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: '1.2.3.4' })).toBe('sin_casos');
    expect(correo.enviados).toHaveLength(0);
  });

  it('un correo mal escrito no busca ni envía', async () => {
    expect(await procesarSolicitudEnlaces(deps(), { correo: 'no-es-correo', ip: '1.2.3.4' })).toBe('invalido');
    expect(await procesarSolicitudEnlaces(deps(), { correo: null, ip: '1.2.3.4' })).toBe('invalido');
  });

  it('modo demostración: una dirección no permitida no busca ni envía', async () => {
    await sembrar('caso', id(1), reloj.getTime() + DIA, { correo: 'nadie@example.com' });
    expect(await procesarSolicitudEnlaces(deps(), { correo: 'nadie@example.com', ip: '1.2.3.4' })).toBe('no_permitido');
    expect(correo.enviados).toHaveLength(0);
  });

  it('EV-46: la cuarta solicitud del mismo correo en una hora no envía', async () => {
    await sembrar('caso', id(1), reloj.getTime() + DIA);
    const resultados = [];
    for (let i = 0; i < 4; i++) {
      resultados.push(await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: `10.0.0.${i}` }));
      reloj = new Date(reloj.getTime() + 11 * 60_000); // pasa la deduplicación de 10 minutos
    }
    expect(resultados).toEqual(['enviado', 'enviado', 'enviado', 'limite_correo']);
    expect(correo.enviados).toHaveLength(3);
  });

  it('EV-107: la 11.ª petición desde una IP en una hora no envía', async () => {
    for (let i = 0; i < 11; i++) await sembrar('caso', id(100 + i), reloj.getTime() + DIA, { correo: `p${i}@example.com` });
    const permitido = () => true;
    const resultados = [];
    for (let i = 0; i < 11; i++) {
      resultados.push(await procesarSolicitudEnlaces(deps({ permitido, correo: crearCorreoConsola({ buzonDemo: BUZON, permitidos: Array.from({ length: 11 }, (_, j) => `p${j}@example.com`), silencioso: true }) }), { correo: `p${i}@example.com`, ip: '9.9.9.9' }));
    }
    expect(resultados.slice(0, LIMITE_ENLACES_POR_IP).every(r => r === 'enviado')).toBe(true);
    expect(resultados[10]).toBe('limite_ip');
  });

  it('EV-108: diez peticiones simultáneas con el mismo correo dan un solo correo', async () => {
    await sembrar('caso', id(1), reloj.getTime() + DIA);
    const resultados = await Promise.all(Array.from({ length: 10 }, (_, i) =>
      procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: `10.0.1.${i}` })));
    expect(correo.enviados).toHaveLength(1);
    expect(resultados.filter(r => r === 'enviado')).toHaveLength(1);
  });

  it('cuotas concurrentes: 30 peticiones simultáneas desde una IP cuentan exacto', async () => {
    const resultados = await Promise.all(Array.from({ length: 30 }, () =>
      procesarSolicitudEnlaces(deps(), { correo: 'x', ip: '7.7.7.7' })));
    expect(resultados.filter(r => r === 'invalido')).toHaveLength(LIMITE_ENLACES_POR_IP);
    expect(resultados.filter(r => r === 'limite_ip')).toHaveLength(30 - LIMITE_ENLACES_POR_IP);
  });

  it('presupuesto global: no más de 50 envíos por hora en total', async () => {
    const correos = Array.from({ length: 55 }, (_, i) => `g${i}@example.com`);
    for (const [i, c] of correos.entries()) await sembrar('caso', id(200 + i), reloj.getTime() + DIA, { correo: c });
    const abierto = crearCorreoConsola({ buzonDemo: BUZON, permitidos: correos, silencioso: true });
    const resultados = await Promise.all(correos.map((c, i) =>
      procesarSolicitudEnlaces(deps({ correo: abierto, permitido: () => true }), { correo: c, ip: `10.1.${i}.1` })));
    expect(abierto.enviados).toHaveLength(PRESUPUESTO_GLOBAL_POR_HORA);
    expect(resultados.filter(r => r === 'presupuesto')).toHaveLength(5);
  });

  it('EV-110: un caso de 13 días y otro de 1 día; pasan 2 días: solo el segundo', async () => {
    // Los reclamos viven 14 días: al de 13 días le queda 1; al de 1 día le quedan 13.
    await sembrar('caso', id(1), reloj.getTime() + 1 * DIA, { titulo: 'Viejo' });
    await sembrar('caso', id(2), reloj.getTime() + 13 * DIA, { titulo: 'Nuevo' });
    reloj = new Date(reloj.getTime() + 2 * DIA);
    expect(await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: '1.2.3.4' })).toBe('enviado');
    const [m] = correo.enviados;
    expect(m!.texto).toContain(id(2));
    expect(m!.texto).not.toContain(id(1));
    // La lectura quitó el vencido del índice.
    expect(await indice.leer(huellaCorreo(CORREO, PEPPER), reloj, 0, 50)).toHaveLength(1);
  });

  it('EV-111: suscripción, reclamo y plazos con el mismo correo: tres enlaces', async () => {
    await sembrar('suscripcion', 'sus_prueba_000000000001', reloj.getTime() + 40 * DIA, { tipoTexto: 'Suscripción', url: 'http://localhost:3000/suscripcion/sus_prueba_000000000001' });
    await sembrar('caso', id(1), reloj.getTime() + 10 * DIA);
    await sembrar('plazos', id(3), reloj.getTime() + 30 * DIA, { tipoTexto: 'Plazos' });
    await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: '1.2.3.4' });
    const [m] = correo.enviados;
    expect(m!.texto).toContain('/suscripcion/sus_prueba_000000000001');
    expect(m!.texto).toContain(`/caso/${id(1)}`);
    expect(m!.texto).toContain(`/caso/${id(3)}`);
  });

  it('se relee cada registro: si su correo ya no produce la huella, no se envía', async () => {
    await sembrar('caso', id(1), reloj.getTime() + DIA);
    registros.set(id(1), registro(id(1), { correo: 'otra@example.com' }));
    expect(await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: '1.2.3.4' })).toBe('sin_casos');
  });

  it('máximo 20 enlaces, los más recientes', async () => {
    for (let i = 0; i < 25; i++) {
      await sembrar('caso', id(300 + i), reloj.getTime() + DIA + i, { creadoEn: new Date(reloj.getTime() - (25 - i) * 60_000).toISOString() });
    }
    await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: '1.2.3.4' });
    const texto = correo.enviados[0]!.texto;
    expect(texto.match(/Abrir: /g)).toHaveLength(MAXIMO_ENLACES);
    expect(texto).toContain(id(324));
    expect(texto).not.toContain(id(300));
  });

  it('si el envío falla, libera la deduplicación', async () => {
    await sembrar('caso', id(1), reloj.getTime() + DIA);
    const roto = { enviar: async () => { throw new Error('red'); }, cancelar: async () => undefined };
    expect(await procesarSolicitudEnlaces(deps({ correo: roto }), { correo: CORREO, ip: '1.2.3.4' })).toBe('fallo');
    expect(await procesarSolicitudEnlaces(deps(), { correo: CORREO, ip: '1.2.3.4' })).toBe('enviado');
  });

  it('el lector de reclamos relee el caso del repositorio', async () => {
    const casos = crearRepositorioMemoria({ ahora: () => reloj });
    const creado = await casos.crear({ persona: PERSONA_EJEMPLO, pais: 'MX', relatoEscrito: RELATO_EJEMPLO, boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
    const leido = await lectorCasos(casos, 'http://localhost:3000/')(creado.id);
    expect(leido).toMatchObject({ correo: PERSONA_EJEMPLO.correo, tipoTexto: 'Reclamo', url: `http://localhost:3000/caso/${creado.id}` });
    expect(await lectorCasos(casos, 'http://localhost:3000')('no_existe')).toBeNull();
  });
});

describe('correo de enlaces', () => {
  it('lleva la marca, no lleva botones de acción ni tokens, y escapa el HTML', () => {
    const { html, texto } = correoEnlaces([{ titulo: '<b>X</b>', tipoTexto: 'Reclamo', estadoTexto: 'Enviado', url: 'http://localhost:3000/caso/abc' }], { demostracion: true });
    expect(html).toContain('<svg');
    expect(html).toContain('reclamo <span');
    expect(html).not.toContain('<b>X</b>');
    expect(html).not.toMatch(/\/a\/|token|accion/i);
    expect(texto).toContain('buzón de prueba');
    expect(correoEnlaces([], { demostracion: false }).texto).not.toContain('buzón de prueba');
  });
});

describe('ipDePlataforma (R3)', () => {
  it('en Vercel usa x-real-ip y no x-forwarded-for', () => {
    const p = new Request('http://x', { headers: { 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '6.6.6.6' } });
    expect(ipDePlataforma(p, { VERCEL: '1' })).toBe('1.1.1.1');
  });
  it('fuera de Vercel ninguna cabecera del cliente cuenta', () => {
    const p = new Request('http://x', { headers: { 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '6.6.6.6' } });
    expect(ipDePlataforma(p, {})).toBe('local');
  });
});

describe('POST /api/mis-enlaces', () => {
  const pedir = (cuerpo: string) => POST(new Request('http://localhost:3000/api/mis-enlaces', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo,
  }));
  const esperarFondo = async () => { await Promise.all(enSegundoPlano.splice(0).map(t => t())); };
  let contenedor: ReturnType<typeof crearContenedorFalso>;

  beforeEach(() => {
    process.env.CORREO_PEPPER = PEPPER;
    process.env.ALLOWED_RECIPIENTS = CORREO;
    reiniciarEnv();
    reiniciarMisEnlaces();
    contenedor = crearContenedorFalso({ ahora: () => reloj, permitidos: [CORREO], correoSilencioso: true });
    (globalThis as { __reclamoListo?: unknown }).__reclamoListo = contenedor;
  });
  afterEach(async () => {
    await esperarFondo();
    delete process.env.CORREO_PEPPER;
    delete process.env.ALLOWED_RECIPIENTS;
    delete process.env.MAINTENANCE;
    reiniciarEnv();
    reiniciarMisEnlaces();
    reiniciarContenedor();
  });

  async function casoDe(persona = PERSONA_EJEMPLO): Promise<string> {
    const c = await contenedor.servicios.casos.crear({ persona, pais: 'MX', relatoEscrito: RELATO_EJEMPLO, boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
    await indiceCorreoMemoria(PEPPER, () => reloj).registrar({ tipo: 'caso', id: c.id, correo: persona.correo, venceEn: new Date(reloj.getTime() + 14 * DIA).toISOString() });
    return c.id;
  }

  it('EV-44: mismo 202 y mismo cuerpo con casos, sin casos y mal escrito', async () => {
    await casoDe();
    const respuestas = await Promise.all([
      pedir(JSON.stringify({ correo: CORREO })),
      pedir(JSON.stringify({ correo: 'sin-casos@example.com' })),
      pedir(JSON.stringify({ correo: 'mal escrito' })),
      pedir('{no es json'),
      pedir(JSON.stringify({ correo: 'x'.repeat(600) })),
    ]);
    const cuerpos = await Promise.all(respuestas.map(r => r.text()));
    expect(respuestas.map(r => r.status)).toEqual([202, 202, 202, 202, 202]);
    expect(new Set(cuerpos)).toEqual(new Set(['{"ok":true}']));
    for (const r of respuestas) expect(r.headers.get('cache-control')).toBe('no-store');
    await esperarFondo();
    const enlaces = contenedor.correo.enviados.filter(m => m.asunto === 'Tus enlaces de Reclamo Listo');
    expect(enlaces).toHaveLength(1);
    expect(enlaces[0]!.para).toBe(CORREO);
  });

  it('EV-109: la respuesta sale antes de buscar (nada se busca hasta después de responder)', async () => {
    await casoDe();
    let leidas = 0;
    const leer = contenedor.servicios.casos.leer.bind(contenedor.servicios.casos);
    contenedor.servicios.casos.leer = async (i) => { leidas++; return leer(i); };
    const conCasos = await pedir(JSON.stringify({ correo: CORREO }));
    const sinCasos = await pedir(JSON.stringify({ correo: 'sin-casos@example.com' }));
    expect(leidas).toBe(0);
    expect(enSegundoPlano).toHaveLength(2);
    expect([conCasos.status, await conCasos.text()]).toEqual([sinCasos.status, await sinCasos.text()]);
    await esperarFondo();
    expect(leidas).toBe(1);
  });

  it('la respuesta nunca trae ids ni cantidades', async () => {
    const idCaso = await casoDe();
    const texto = await (await pedir(JSON.stringify({ correo: CORREO }))).text();
    expect(texto).not.toContain(idCaso);
    expect(texto).not.toMatch(/\d/);
  });

  it('un cuerpo de más de 512 bytes recibe 202 y no se procesa el correo', async () => {
    await casoDe();
    const r = await pedir(JSON.stringify({ correo: CORREO, relleno: 'x'.repeat(520) }));
    expect(r.status).toBe(202);
    await esperarFondo();
    expect(contenedor.correo.enviados.filter(m => m.asunto === 'Tus enlaces de Reclamo Listo')).toHaveLength(0);
  });

  it('R9: sin CORREO_PEPPER responde 404', async () => {
    delete process.env.CORREO_PEPPER;
    reiniciarEnv();
    const r = await pedir(JSON.stringify({ correo: CORREO }));
    expect(r.status).toBe(404);
    expect(enSegundoPlano).toHaveLength(0);
  });
});
