// Avisos de plazo, agregado durable y tarea diaria (06 §6, R2, R3, R8, R9; EV-69, EV-106, EV-118).
import { describe, expect, it } from 'vitest';
import type { AgregadoPlazos, MensajeCorreo, ServicioCorreo } from '@/contracts';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { avisosDePlazos, instanteLocal, NOTA_BUZON, ROTULO_DEMO } from '@/services/plazos/avisos';
import { registrarCorreoAvisos } from '@/services/plazos/correoAvisos';
import { ABANDONO_MS, despacharAvisos } from '@/services/plazos/despacho';
import { ErrorResend } from '@/services/correo';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { clavePresupuestoGlobal, PRESUPUESTO_GLOBAL_POR_HORA } from '@/services/misEnlaces/solicitar';
import { PRESUPUESTO_CRON_POR_HORA, PRESUPUESTO_RUTA_POR_HORA, presupuestoCron, presupuestoRuta } from '@/services/plazos/presupuesto';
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
  const despachar = (segundosDemo?: number | { maxEnvios: number }) => despacharAvisos({
    casos, correo, ahora: ahora(), urlBase: 'https://ejemplo.test', buzonDemo: 'buzon-demo@reclamolisto.test',
    permitidos: ['persona@example.com'],
    ...(typeof segundosDemo === 'object' ? segundosDemo : { segundosDemo }),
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
      para: 'buzon-demo@reclamolisto.test', cc: 'persona@example.com', claveIdempotencia: `aviso:${ID}:retracto:antes`,
    });
    // El siguiente aviso queda en la agenda y sale una vez en su día.
    p.ir('2027-01-27T15:00:00.000Z');
    await p.despachar();
    await p.despachar();
    expect(p.enviados.map(m => m.claveIdempotencia)).toEqual([`aviso:${ID}:retracto:antes`, `aviso:${ID}:reclamo_directo:antes`]);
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
    expect(p.enviados[0]?.claveIdempotencia).toBe(`aviso:${ID}:retracto:demo`);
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

describe('entrega al menos una vez (sin perder ni duplicar avisos)', () => {
  const CLAVE = `aviso:${ID}:retracto:antes`;

  async function conCorreo(p: ReturnType<typeof preparar>, correo = 'persona@example.com') {
    await p.casos.guardarPlazos(p.agregado, null);
    await registrarCorreoAvisos(ID, correo, { casos: p.casos, ahora: p.ahora() });
  }

  /** Proveedor que deduplica por clave como el real: misma clave y otro contenido → 409. */
  function proveedorConDeduplicacion(o: { incierto?: number; alEnviar?: () => Promise<void> } = {}) {
    const entregas = new Map<string, string>();
    const llamadas: MensajeCorreo[] = [];
    let incierto = o.incierto ?? 0;
    const correo: ServicioCorreo = {
      async enviar(m) {
        llamadas.push(m);
        await o.alEnviar?.();
        const huella = JSON.stringify({ ...m, claveIdempotencia: undefined });
        const previa = entregas.get(m.claveIdempotencia ?? '');
        if (previa !== undefined && previa !== huella) throw new ErrorResend('enviar', { name: 'invalid_idempotent_request', message: 'x', statusCode: 409 });
        entregas.set(m.claveIdempotencia ?? '', huella);
        // Acepta la entrega pero el llamador no se entera: resultado incierto.
        if (incierto > 0) { incierto -= 1; throw new Error('timeout'); }
        return { id: 'c1' };
      },
      async cancelar() { /* sin programados */ },
    };
    return { correo, entregas, llamadas };
  }

  const despacharCon = (p: ReturnType<typeof preparar>, correo: ServicioCorreo, extra: Partial<Parameters<typeof despacharAvisos>[0]> = {}) =>
    despacharAvisos({ casos: p.casos, correo, ahora: p.ahora(), urlBase: 'https://ejemplo.test', buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: ['persona@example.com', 'otra@example.com'], ...extra });

  it('un resultado incierto se reintenta con la misma clave y el proveedor entrega una sola vez', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    const prov = proveedorConDeduplicacion({ incierto: 1 });
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 1 });
    expect(prov.llamadas.map(m => m.claveIdempotencia)).toEqual([CLAVE, CLAVE]);
    expect(prov.entregas.size).toBe(1);
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']?.estado).toBe('hecho');
  });

  it('sonda 2: al cruzar la medianoche la clave no cambia y no hay segunda entrega', async () => {
    const p = preparar();
    await conCorreo(p);
    // 23:59 de México: el proveedor acepta, pero la función muere antes de registrar el resultado.
    p.ir('2026-12-17T05:59:00.000Z');
    const prov = proveedorConDeduplicacion({ incierto: 1 });
    let caer = true;
    const casos = { ...p.casos, leerPlazos: p.casos.leerPlazos, plazosConAvisoHasta: p.casos.plazosConAvisoHasta, reservarAvisoPlazo: p.casos.reservarAvisoPlazo,
      async guardarPlazos(a: AgregadoPlazos, prox: Date | null) {
        if (caer && a.avisos['retracto:antes:i1']?.estado === 'fallo') { caer = false; throw new Error('caída'); }
        return p.casos.guardarPlazos(a, prox);
      } };
    await expect(despacharCon({ ...p, casos } as unknown as ReturnType<typeof preparar>, prov.correo)).rejects.toThrow('caída');
    // 00:11 de México del día siguiente, pasado el abandono: el reintento usa la misma clave y el mismo envío.
    p.ir('2026-12-17T06:11:00.000Z');
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 1 });
    expect(new Set(prov.llamadas.map(m => m.claveIdempotencia))).toEqual(new Set([CLAVE]));
    expect(prov.llamadas[1]).toEqual(prov.llamadas[0]);
    expect(prov.entregas.size).toBe(1);
  });

  it('sonda 3: el reintento reenvía exactamente el envío congelado aunque cambie el correo en medio', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    let cambiado = false;
    const prov = proveedorConDeduplicacion({
      incierto: 1,
      alEnviar: async () => {
        if (cambiado) return;
        cambiado = true;
        await registrarCorreoAvisos(ID, 'otra@example.com', { casos: p.casos, ahora: p.ahora() });
      },
    });
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 1, fallidos: 0 });
    expect(prov.llamadas).toHaveLength(2);
    expect(prov.llamadas[1]).toEqual(prov.llamadas[0]);
    expect(prov.llamadas[0]?.cc).toBe('persona@example.com');
    const final = await p.casos.leerPlazos(ID);
    expect(final?.correo).toBe('otra@example.com');
    expect(final?.avisos['retracto:antes']?.estado).toBe('hecho');
  });

  it('sonda 1: si la función cae al guardar el intento, nada queda reservado y la pasada siguiente envía', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    const prov = proveedorConDeduplicacion();
    let caer = true;
    const casos = {
      ...p.casos,
      leerPlazos: p.casos.leerPlazos, plazosConAvisoHasta: p.casos.plazosConAvisoHasta, reservarAvisoPlazo: p.casos.reservarAvisoPlazo,
      async guardarPlazos(a: AgregadoPlazos, prox: Date | null) {
        if (caer && a.avisos['retracto:antes:i1']?.estado === 'pendiente') { caer = false; throw new Error('caída'); }
        return p.casos.guardarPlazos(a, prox);
      },
    };
    await expect(despacharAvisos({ casos, correo: prov.correo, ahora: p.ahora(), urlBase: 'https://ejemplo.test', buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [] })).rejects.toThrow('caída');
    expect(prov.llamadas).toHaveLength(0);
    p.avanzar(60_000);
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 1 });
    expect(prov.entregas.size).toBe(1);
  });

  it('si la función cae después de reservar (con el pendiente ya guardado), se recupera pasado el abandono', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    const prov = proveedorConDeduplicacion();
    const casos = { ...p.casos, leerPlazos: p.casos.leerPlazos, plazosConAvisoHasta: p.casos.plazosConAvisoHasta, guardarPlazos: p.casos.guardarPlazos,
      async reservarAvisoPlazo(id: string, clave: string) { await p.casos.reservarAvisoPlazo(id, clave); throw new Error('caída'); } };
    await expect(despacharAvisos({ casos, correo: prov.correo, ahora: p.ahora(), urlBase: 'https://ejemplo.test', buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [] })).rejects.toThrow('caída');
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 0 });
    p.avanzar(ABANDONO_MS + 1);
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 1 });
    expect(prov.entregas.size).toBe(1);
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

  it('tres resultados inciertos en un día: no se cierra, sigue en agenda y al día siguiente sale con la misma clave', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    p.fallarCon(new Error('a'), new Error('b'), new Error('c'));
    await p.despachar();
    expect(p.llamadas()).toBe(3);
    p.avanzar(60 * 60_000);
    expect(await p.despachar()).toMatchObject({ enviados: 0, fallidos: 0 });
    expect(p.llamadas()).toBe(3);
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']).toBeUndefined();
    p.ir('2026-12-17T15:00:00.000Z');
    expect(await p.despachar()).toMatchObject({ enviados: 1 });
    expect(p.enviados.map(m => m.claveIdempotencia)).toEqual([CLAVE]);
  });

  it('sonda A: caída tras reservar y el cron real 24 h después: el aviso sale (no se cierra por antigüedad)', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z'); // vercel.json: «0 15 * * *»
    const prov = proveedorConDeduplicacion();
    const casos = { ...p.casos, leerPlazos: p.casos.leerPlazos, plazosConAvisoHasta: p.casos.plazosConAvisoHasta, guardarPlazos: p.casos.guardarPlazos,
      async reservarAvisoPlazo(id: string, clave: string) { await p.casos.reservarAvisoPlazo(id, clave); throw new Error('caída'); } };
    await expect(despacharAvisos({ casos, correo: prov.correo, ahora: p.ahora(), urlBase: 'https://ejemplo.test', buzonDemo: 'buzon-demo@reclamolisto.test', permitidos: [] })).rejects.toThrow('caída');
    p.ir('2026-12-17T15:00:00.000Z');
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 1, fallidos: 0 });
    expect(prov.llamadas.map(m => m.claveIdempotencia)).toEqual([CLAVE]);
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']?.estado).toBe('hecho');
  });

  it('sin entrega aceptada y con el plazo ya vencido, se cierra como fallo y queda registrado', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    p.fallarCon(new Error('a'), new Error('b'), new Error('c'));
    await p.despachar();
    p.ir('2026-12-25T15:00:00.000Z');
    expect(await p.despachar()).toMatchObject({ enviados: 0, fallidos: 1 });
    const final = await p.casos.leerPlazos(ID);
    expect(final?.avisos['retracto:antes']).toMatchObject({ estado: 'fallo', clave: CLAVE, idProveedor: null });
    expect(JSON.stringify(final?.avisos['retracto:antes'])).not.toContain('@');
    expect(p.llamadas()).toBe(3);
  });

  it('sonda C: un pendiente de una revisión anterior, sin envío congelado, conserva su clave y no duplica', async () => {
    const p = preparar();
    await conCorreo(p);
    const vieja = `${CLAVE}:2026-12-16`;
    const previo = await p.casos.leerPlazos(ID);
    await p.casos.guardarPlazos({ ...previo!, avisos: { ...previo!.avisos,
      'retracto:antes:i1': { estado: 'pendiente', clave: vieja, idProveedor: null, en: '2026-12-16T15:00:00.000Z' } } }, new Date('2026-12-16T15:00:00.000Z'));
    const prov = proveedorConDeduplicacion();
    prov.entregas.set(vieja, 'aceptada antes de perder la respuesta');
    p.ir('2026-12-16T15:11:00.000Z');
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 1 });
    expect(prov.llamadas.map(m => m.claveIdempotencia)).toEqual([vieja]);
    expect(prov.entregas.size).toBe(1);
    const final = await p.casos.leerPlazos(ID);
    expect(final?.avisos['retracto:antes']?.estado).toBe('hecho');
    expect(final?.avisos['retracto:antes:i1']?.envio?.asunto).toMatch(/arrepentirte/);
  });

  it('si ya hay una entrega aceptada registrada en un intento, no se reenvía', async () => {
    const p = preparar();
    await conCorreo(p);
    const previo = await p.casos.leerPlazos(ID);
    await p.casos.guardarPlazos({ ...previo!, avisos: { ...previo!.avisos,
      'retracto:antes:i1': { estado: 'hecho', clave: CLAVE, idProveedor: 'c0', en: '2026-12-16T15:00:00.000Z' } } }, new Date('2026-12-16T15:00:00.000Z'));
    p.ir('2026-12-16T16:00:00.000Z');
    await p.despachar();
    expect(p.llamadas()).toBe(0);
    expect((await p.casos.leerPlazos(ID))?.avisos['retracto:antes']).toMatchObject({ estado: 'hecho', idProveedor: 'c0' });
  });

  it('con el cupo propio de la tarea agotado, el aviso queda en agenda sin gastar intentos y sale después', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    const almacen = crearAlmacenMemoria(p.ahora);
    const presupuesto = presupuestoCron(almacen);
    for (let i = 0; i < PRESUPUESTO_CRON_POR_HORA; i++) await presupuesto(p.ahora());
    const prov = proveedorConDeduplicacion();
    expect(await despacharCon(p, prov.correo, { presupuesto })).toMatchObject({ enviados: 0, pospuestos: 1 });
    expect(prov.llamadas).toHaveLength(0);
    const tras = await p.casos.leerPlazos(ID);
    expect(Object.keys(tras?.avisos ?? {}).filter(k => k.startsWith('retracto:antes'))).toEqual([]);
    expect(await p.casos.plazosConAvisoHasta(p.ahora(), 10)).toEqual([ID]);
    p.ir('2026-12-17T15:00:00.000Z');
    expect(await despacharCon(p, prov.correo, { presupuesto })).toMatchObject({ enviados: 1 });
  });

  it('sonda B: «mis enlaces» y la ruta pública agotados no tocan el cupo de la tarea', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    const almacen = crearAlmacenMemoria(p.ahora);
    for (let i = 0; i < PRESUPUESTO_GLOBAL_POR_HORA + 5; i++) await almacen.ejecutar('contar', [clavePresupuestoGlobal(p.ahora())], ['3600']);
    const ruta = presupuestoRuta(almacen);
    for (let i = 0; i < PRESUPUESTO_RUTA_POR_HORA; i++) expect(await ruta(p.ahora())).toBe(true);
    expect(await ruta(p.ahora())).toBe(false);
    const prov = proveedorConDeduplicacion();
    expect(await despacharCon(p, prov.correo, { presupuesto: presupuestoCron(almacen) })).toMatchObject({ enviados: 1, pospuestos: 0 });
  });

  it('el tope por pasada deja el resto en agenda', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    const prov = proveedorConDeduplicacion();
    expect(await despacharCon(p, prov.correo, { maxEnvios: 0 })).toMatchObject({ enviados: 0, pospuestos: 1 });
    expect(await despacharCon(p, prov.correo)).toMatchObject({ enviados: 1 });
  });

  it('maxEnvios 1 acota las llamadas al proveedor, también las inciertas: una sola por pasada', async () => {
    const p = preparar();
    await conCorreo(p);
    p.ir('2026-12-16T15:00:00.000Z');
    p.fallarCon(new Error('a'), new Error('b'), new Error('c'));
    expect(await p.despachar({ maxEnvios: 1 })).toMatchObject({ enviados: 0, pospuestos: 1 });
    expect(p.llamadas()).toBe(1);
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
