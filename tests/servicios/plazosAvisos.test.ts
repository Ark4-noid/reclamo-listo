// Avisos de plazo, agregado durable y tarea diaria (06 §6, R2, R3, R8, R9; EV-69, EV-106, EV-118).
import { describe, expect, it } from 'vitest';
import type { AgregadoPlazos, MensajeCorreo, ServicioCorreo } from '@/contracts';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { avisosDePlazos, instanteLocal, NOTA_BUZON, ROTULO_DEMO } from '@/services/plazos/avisos';
import { registrarCorreoAvisos } from '@/services/plazos/correoAvisos';
import { ABANDONO_MS, despacharAvisos } from '@/services/plazos/despacho';
import { ErrorResend } from '@/services/correo';
import { plazoAlDia } from '@/services/plazos/vigencia';
import { vistaDeAgregado } from '@/services/plazos/vista';
import { calcularPlazos } from '@/services/plazos/calcular';
import { NORMAS_TABLA } from '@/services/plazos/normas';

const ID = 'caso_plazos_avisos_000000001';
const DIA = 86_400_000;

function plazosMx(hoy: string) {
  return calcularPlazos({ pais: 'MX', fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11', modalidad: 'a_distancia', tipo: 'producto' },
    hoy, { normas: NORMAS_TABLA }).plazos;
}

function preparar(inicio = '2026-12-11T18:00:00.000Z') {
  let reloj = Date.parse(inicio);
  const ahora = () => new Date(reloj);
  const casos = crearRepositorioMemoria({ ahora });
  const enviados: MensajeCorreo[] = [];
  const fallas: unknown[] = [];
  let llamadas = 0;
  const correo: ServicioCorreo = {
    async enviar(m) {
      llamadas += 1;
      if (fallas.length > 0) throw fallas.shift();
      enviados.push(m); return { id: `c${enviados.length}` };
    },
    async cancelar() { /* sin programados */ },
  };
  const base = casoV2Ejemplo('plazos');
  const agregado: AgregadoPlazos = {
    id: ID, pais: 'MX', tienda: 'Casa Norte', producto: 'Cafetera Aroma 12', monto: 1899, moneda: 'MXN',
    fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11', plazos: plazosMx('2026-12-11'), correo: null, cambiosCorreo: 0,
    avisos: {}, venceEn: '2027-02-18T23:59:59.999Z', actualizadoEn: ahora().toISOString(),
  };
  const despachar = (segundosDemo?: number) => despacharAvisos({
    casos, correo, ahora: ahora(), urlBase: 'https://ejemplo.test', buzonDemo: 'buzon-demo@reclamolisto.test',
    permitidos: ['persona@example.com'], segundosDemo,
  });
  return {
    casos, enviados, base, agregado, ahora, despachar,
    fallarCon(...e: unknown[]) { fallas.push(...e); },
    llamadas: () => llamadas,
    avanzar(ms: number) { reloj += ms; },
    ir(iso: string) { reloj = Date.parse(iso); },
  };
}

describe('programación de avisos', () => {
  it('retracto 2 días antes y los demás 15 días antes, a las 9:00 de México', () => {
    const { agregado } = preparar();
    const avisos = avisosDePlazos({ ...agregado, correo: 'persona@example.com' }, { urlBase: 'https://ejemplo.test', desde: new Date('2026-12-11T18:00:00Z') });
    const retracto = avisos.find(a => a.plazoId === 'retracto');
    const reclamo = avisos.find(a => a.plazoId === 'reclamo_directo');
    expect(instanteLocal('2026-12-16', 9, 'MX').toISOString()).toBe('2026-12-16T15:00:00.000Z');
    expect(retracto?.programadoPara.toISOString()).toBe('2026-12-16T15:00:00.000Z');
    expect(retracto?.correo.asunto).toBe('Te quedan 2 días para arrepentirte de tu compra en Casa Norte (estimación)');
    expect(reclamo?.programadoPara.toISOString()).toBe('2027-01-27T15:00:00.000Z');
    expect(reclamo?.correo.asunto).toBe('Tu plazo para reclamar a la tienda por tu Cafetera Aroma 12 termina el 11 de febrero de 2027');
    for (const a of avisos) {
      expect(a.correo.texto).toContain(NOTA_BUZON);
      expect(a.correo.texto).toContain('https://');
      expect(a.correo.texto).toContain(`https://ejemplo.test/plazos/${ID}`);
      expect(a.correo.texto).not.toMatch(/token|\/a\//);
      expect(a.claveIdempotencia).toBe(`aviso:${ID}:${a.plazoId}:antes`);
    }
  });

  it('con menos de 3 días, el aviso de retracto sale 1 día antes', () => {
    const { agregado } = preparar();
    const [retracto] = avisosDePlazos({ ...agregado, correo: 'persona@example.com' },
      { urlBase: '', desde: new Date('2026-12-16T18:00:00Z') }).filter(a => a.plazoId === 'retracto');
    expect(retracto?.programadoPara.toISOString()).toBe('2026-12-17T15:00:00.000Z');
    expect(retracto?.correo.asunto).toBe('Te queda 1 día para arrepentirte de tu compra en Casa Norte (estimación)');
  });

  it('PLAZOS_DEMO_SECONDS adelanta el de retracto, con su rótulo', () => {
    const { agregado } = preparar();
    const desde = new Date('2026-12-11T18:00:00Z');
    const [demo] = avisosDePlazos({ ...agregado, correo: 'persona@example.com' }, { urlBase: '', desde, segundosDemo: 30 })
      .filter(a => a.plazoId === 'retracto');
    expect(demo?.tipoAviso).toBe('demo');
    expect(demo?.programadoPara.getTime()).toBe(desde.getTime() + 30_000);
    expect(demo?.correo.texto.startsWith(ROTULO_DEMO)).toBe(true);
  });

  it('el mínimo legal se anuncia como «al menos hasta», nunca «vence el»', () => {
    const { agregado } = preparar();
    const garantia = calcularPlazos({ pais: 'MX', fechaCompra: '2026-12-08', fechaEntrega: '2026-12-11', modalidad: 'presencial',
      tipo: 'producto', ofrecidoConGarantia: true }, '2026-12-11', { normas: NORMAS_TABLA }).plazos.find(p => p.id === 'garantia_ofrecida')!;
    const [aviso] = avisosDePlazos({ ...agregado, plazos: [garantia], correo: 'persona@example.com' }, { urlBase: '', desde: new Date('2026-12-11T18:00:00Z') });
    expect(aviso?.correo.asunto).toBe('La garantía de tu Cafetera Aroma 12 dura al menos hasta el 11 de marzo de 2027');
  });
});

describe('«Avísame» (R3)', () => {
  it('guarda el correo, es idempotente con el mismo y permite tres cambios', async () => {
    const p = preparar();
    await p.casos.guardarPlazos(p.agregado, null);
    const d = { casos: p.casos, ahora: p.ahora() };
    const primero = await registrarCorreoAvisos(ID, 'Persona@Example.com', d);
    expect(primero).toMatchObject({ correo: 'persona@example.com', cambiosCorreo: 0 });
    expect(await p.casos.plazosConAvisoHasta(new Date('2026-12-16T15:00:00Z'), 10)).toEqual([ID]);
    expect((await registrarCorreoAvisos(ID, 'persona@example.com', d)).cambiosCorreo).toBe(0);
    for (const n of [1, 2, 3]) expect((await registrarCorreoAvisos(ID, `otra${n}@example.com`, d)).cambiosCorreo).toBe(n);
    await expect(registrarCorreoAvisos(ID, 'cuarta@example.com', d)).rejects.toMatchObject({ codigo: 'LIMITE_CAMBIOS_CORREO' });
  });

  it('sin agregado guardado lo crea desde un caso vivo en plazos_guardados', async () => {
    const p = preparar();
    const creado = await p.casos.crear({ tipo: 'plazos', persona: null, pais: 'MX', relatoEscrito: null,
      boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
    await expect(registrarCorreoAvisos(creado.id, 'persona@example.com', { casos: p.casos, ahora: p.ahora() }))
      .rejects.toMatchObject({ codigo: 'CASO_NO_EXISTE' });
  });
});

describe('tarea diaria', () => {
  it('EV-69 y EV-106: dos corridas el mismo día envían un solo correo por plazo', async () => {
    const p = preparar();
    await p.casos.guardarPlazos(p.agregado, null);
    await registrarCorreoAvisos(ID, 'persona@example.com', { casos: p.casos, ahora: p.ahora() });
    expect(await p.despachar()).toMatchObject({ enviados: 0 });
    p.ir('2026-12-16T15:00:00.000Z');
    expect(await p.despachar()).toMatchObject({ enviados: 1 });
    expect(await p.despachar()).toMatchObject({ enviados: 0 });
    expect(p.enviados).toHaveLength(1);
    expect(p.enviados[0]).toMatchObject({
      para: 'buzon-demo@reclamolisto.test', cc: 'persona@example.com', claveIdempotencia: `aviso:${ID}:retracto:antes:2026-12-16`,
    });
    // El siguiente aviso queda en la agenda y sale una vez en su día.
    p.ir('2027-01-27T15:00:00.000Z');
    await p.despachar();
    await p.despachar();
    expect(p.enviados.map(m => m.claveIdempotencia)).toEqual([`aviso:${ID}:retracto:antes:2026-12-16`, `aviso:${ID}:reclamo_directo:antes:2027-01-27`]);
    expect((await p.casos.leerPlazos(ID))?.avisos['reclamo_directo:antes']?.estado).toBe('hecho');
    expect(await p.casos.plazosConAvisoHasta(new Date('2027-02-18T00:00:00Z'), 10)).toEqual([]);
  });

  it('un aviso que ya salió no vuelve a salir aunque cambie el destinatario', async () => {
    const p = preparar();
    await p.casos.guardarPlazos(p.agregado, null);
    await registrarCorreoAvisos(ID, 'persona@example.com', { casos: p.casos, ahora: p.ahora() });
    p.ir('2026-12-16T15:00:00.000Z');
    await p.despachar();
    await registrarCorreoAvisos(ID, 'otra@example.com', { casos: p.casos, ahora: p.ahora() });
    await p.despachar();
    expect(p.enviados).toHaveLength(1);
  });

  it('el destinatario fuera de la lista permitida no va en copia: todo al buzón de prueba', async () => {
    const p = preparar();
    await p.casos.guardarPlazos(p.agregado, null);
    await registrarCorreoAvisos(ID, 'alguien@otro.test', { casos: p.casos, ahora: p.ahora() });
    p.ir('2026-12-16T15:00:00.000Z');
    await p.despachar();
    expect(p.enviados[0]).toMatchObject({ para: 'buzon-demo@reclamolisto.test', cc: undefined });
  });

  it('modo demostración: el aviso de retracto sale a los segundos configurados', async () => {
    const p = preparar();
    await p.casos.guardarPlazos(p.agregado, null);
    const d = { casos: p.casos, ahora: p.ahora(), segundosDemo: 20 };
    await registrarCorreoAvisos(ID, 'persona@example.com', d);
    p.avanzar(21_000);
    expect(await p.despachar(20)).toMatchObject({ enviados: 1 });
    expect(p.enviados[0]?.texto).toContain(ROTULO_DEMO);
    expect(p.enviados[0]?.claveIdempotencia).toBe(`aviso:${ID}:retracto:demo:2026-12-11`);
  });
});

describe('R8: los plazos duran más que el caso', () => {
  it('EV-118: 20 días después el caso ya no existe y los plazos se leen del agregado', async () => {
    const p = preparar();
    // El caso dura 14 días; el agregado no depende de él (aquí nunca hubo caso con este id).
    await p.casos.guardarPlazos(p.agregado, null);
    p.avanzar(20 * DIA);
    expect(await p.casos.leerSinEfectos(ID)).toBeNull();
    const agregado = await p.casos.leerPlazos(ID);
    expect(agregado).not.toBeNull();
    const vista = vistaDeAgregado(agregado!, { ahora: p.ahora(), casoVigente: false, avisosActivos: true });
    expect(vista.casoVigente).toBe(false);
    expect(vista).not.toHaveProperty('correo');
    // Al día: el retracto (estimación en días hábiles) «pudo terminar»; la reclamación sigue vigente.
    expect(vista.plazos.find(x => x.id === 'retracto')?.estado).toBe('pudo_terminar');
    expect(vista.plazos.find(x => x.id === 'reclamo_directo')?.estado).toBe('vigente');
  });

  it('plazoAlDia usa las mismas reglas del núcleo', () => {
    const [retracto] = plazosMx('2026-12-11');
    expect(plazoAlDia(retracto!, '2026-12-11')).toEqual(retracto);
    expect(plazoAlDia(retracto!, '2026-12-16').estado).toBe('por_vencer');
  });
});

describe('entrega al menos una vez (sin perder avisos)', () => {
  async function conCorreo(p: ReturnType<typeof preparar>) {
    await p.casos.guardarPlazos(p.agregado, null);
    await registrarCorreoAvisos(ID, 'persona@example.com', { casos: p.casos, ahora: p.ahora() });
  }

  it('un fallo transitorio del proveedor se reintenta en la pasada siguiente, con la misma clave y una sola entrega', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    p.fallarCon(new Error('provider timeout person@example.com'));
    expect(await p.despachar()).toMatchObject({ enviados: 0, fallidos: 1 });
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']).toBeUndefined();
    p.avanzar(60 * 60_000);
    expect(await p.despachar()).toMatchObject({ enviados: 1, fallidos: 0 });
    expect(p.llamadas()).toBe(2);
    expect(p.enviados.map(m => m.claveIdempotencia)).toEqual([`aviso:${ID}:retracto:antes:2026-12-16`]);
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']?.estado).toBe('hecho');
    expect(await p.despachar()).toMatchObject({ enviados: 0 });
  });

  it('un rechazo definitivo cierra el aviso sin reintentos', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    p.fallarCon(new ErrorResend('enviar', { name: 'validation_error', message: 'x', statusCode: 422 }));
    expect(await p.despachar()).toMatchObject({ fallidos: 1 });
    p.avanzar(60 * 60_000);
    expect(await p.despachar()).toMatchObject({ enviados: 0, fallidos: 0 });
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']?.estado).toBe('fallo');
    expect(p.llamadas()).toBe(1);
  });

  it('los reintentos están acotados: tras tres fallos inciertos el aviso queda en fallo', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    p.fallarCon(new Error('a'), new Error('b'), new Error('c'));
    for (let i = 0; i < 4; i++) { await p.despachar(); p.avanzar(60 * 60_000); }
    expect(p.llamadas()).toBe(3);
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']?.estado).toBe('fallo');
  });

  it('una reserva abandonada (la función murió antes de enviar) se recupera pasado el plazo de abandono', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    // Simula una pasada que reservó, dejó el efecto pendiente y murió antes de llamar al proveedor.
    expect(await p.casos.reservarAvisoPlazo(ID, 'retracto:antes:i1')).toBe(true);
    const previo = await p.casos.leerPlazos(ID) as AgregadoPlazos;
    const pendiente = { estado: 'pendiente' as const, clave: `aviso:${ID}:retracto:antes:2026-12-16`, idProveedor: null, en: p.ahora().toISOString() };
    await p.casos.guardarPlazos({ ...previo, avisos: { ...previo.avisos, 'retracto:antes:i1': pendiente } }, p.ahora());
    expect(await p.despachar()).toMatchObject({ enviados: 0 });
    p.avanzar(ABANDONO_MS + 1);
    expect(await p.despachar()).toMatchObject({ enviados: 1 });
    expect(p.enviados[0]?.claveIdempotencia).toBe(`aviso:${ID}:retracto:antes:2026-12-16`);
  });

  it('un despacho atrasado no inventa días: si el plazo ya pudo terminar, el aviso se cancela', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-25T15:00:00.000Z');
    expect(await p.despachar()).toMatchObject({ enviados: 0 });
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']?.estado).toBe('cancelado');
  });

  it('un despacho atrasado con el plazo aún vigente cuenta los días desde el día del envío', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-17T15:00:00.000Z');
    await p.despachar();
    expect(p.enviados[0]?.asunto).toBe('Te queda 1 día para arrepentirte de tu compra en Casa Norte (estimación)');
  });
});

describe('escrituras concurrentes del agregado', () => {
  it('cuatro cambios simultáneos con dos restantes: entra uno, los demás chocan con el límite y queda el último guardado', async () => {
    const p = preparar();
    await p.casos.guardarPlazos({ ...p.agregado, correo: 'a@example.com', cambiosCorreo: 2 }, null);
    const correos = ['b@example.com', 'c@example.com', 'd@example.com', 'e@example.com'];
    const r = await Promise.allSettled(correos.map(c => registrarCorreoAvisos(ID, c, { casos: p.casos, ahora: p.ahora() })));
    const aceptados = r.filter(x => x.status === 'fulfilled');
    expect(aceptados).toHaveLength(1);
    for (const x of r.filter(y => y.status === 'rejected')) expect((x as PromiseRejectedResult).reason).toMatchObject({ codigo: 'LIMITE_CAMBIOS_CORREO' });
    const final = await p.casos.leerPlazos(ID);
    expect(final?.cambiosCorreo).toBe(3);
    expect(final?.correo).toBe((aceptados[0] as PromiseFulfilledResult<AgregadoPlazos>).value.correo);
  });

  it('un cambio de correo mientras el proveedor envía no se pierde con el guardado del despacho', async () => {
    const p = preparar();
    await p.casos.guardarPlazos(p.agregado, null);
    await registrarCorreoAvisos(ID, 'persona@example.com', { casos: p.casos, ahora: p.ahora() });
    p.ir('2026-12-16T15:00:00.000Z');
    const casos = p.casos;
    const correo: ServicioCorreo = {
      async enviar() {
        await registrarCorreoAvisos(ID, 'nuevo@example.com', { casos, ahora: p.ahora() });
        return { id: 'c1' };
      },
      async cancelar() { /* sin programados */ },
    };
    await despacharAvisos({ casos, correo, ahora: p.ahora(), urlBase: 'https://ejemplo.test', buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [] });
    const final = await casos.leerPlazos(ID);
    expect(final?.correo).toBe('nuevo@example.com');
    expect(final?.cambiosCorreo).toBe(1);
    expect(final?.avisos['retracto:antes']?.estado).toBe('hecho');
  });
});
