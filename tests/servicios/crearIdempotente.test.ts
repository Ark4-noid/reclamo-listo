import { describe, expect, it } from 'vitest';
import type { OpcionesCrear } from '@/contracts';
import { crearRepositorioMemoria } from '@/fakes/repositorioMemoria';
import { crearRepositorioSuscripcionesMemoria } from '@/fakes/repositorioSuscripcionesMemoria';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearRepositorioSuscripciones } from '@/services/suscripciones/repositorio';
import { crearAlmacenMemoria, type AlmacenMemoria } from '@/services/redis/almacenMemoria';
import { obtenerModuloTipo } from '@/services/tipos';

const ahora = () => new Date('2026-12-12T15:00:00.000Z');
const CLAVE = `entrada:${'x'.repeat(21)}`;

function banco(tipo: string, variante: string, almacen: AlmacenMemoria = crearAlmacenMemoria(ahora)) {
  const casos = variante === 'redis' ? crearRepositorioRedis(almacen, { ahora }) : crearRepositorioMemoria({ ahora });
  const suscripciones = variante === 'redis' ? crearRepositorioSuscripciones(almacen, { ahora }) : crearRepositorioSuscripcionesMemoria({ ahora });
  return {
    almacen, casos,
    crear(opciones?: OpcionesCrear, valor = 1) {
      return tipo === 'caso' ? casos.crear({ persona: null, pais: 'MX', relatoEscrito: `Texto de la primera entrada ${valor}.`,
        boleta: { mime: 'image/png', bytes: new Uint8Array([valor]) }, audio: null }, opciones)
        : suscripciones.crear({ persona: null, captura: { mime: 'image/png', bytes: new Uint8Array([valor]) } }, opciones);
    },
    iniciar: (id: string) => tipo === 'caso' ? casos.iniciarCorrida(id) : suscripciones.iniciarCorrida(id),
    archivo: (id: string) => tipo === 'caso' ? casos.leerBoleta(id) : suscripciones.leerCaptura(id),
  };
}

describe.each(['caso', 'suscripcion'])('creación idempotente de %s', tipo => {
  it.each(['memoria', 'redis'])('dos creaciones concurrentes preservan el primer registro y su archivo (%s)', async variante => {
    const b = banco(tipo, variante);
    const [a, c] = await Promise.all([b.crear({ claveIdempotencia: CLAVE }), b.crear({ claveIdempotencia: CLAVE }, 2)]);
    expect(a).toEqual(c);
    expect((await b.archivo(a.id))!.bytes).toEqual(new Uint8Array([1]));
    await b.iniciar(a.id);
    const despues = await b.crear({ claveIdempotencia: CLAVE });
    expect(despues).toMatchObject({ id: a.id, estado: 'procesando', corridas: 1 });
    if (variante === 'redis') {
      expect(b.almacen.claves().filter(k => new RegExp(`^${tipo === 'caso' ? 'caso' : 'sus'}:[^:]+$`).test(k))).toEqual([`${tipo === 'caso' ? 'caso' : 'sus'}:${a.id}`]);
    }
  });

  it('caída después de escribir en Redis: el proceso nuevo recupera el mismo destino', async () => {
    const almacen = crearAlmacenMemoria(ahora);
    const ejecutar = almacen.ejecutar.bind(almacen);
    let perderRespuesta = true;
    let destino = '';
    almacen.ejecutar = async (...args) => {
      const resultado = await ejecutar(...args);
      if (args[0] === 'crearIdempotente' && perderRespuesta) {
        perderRespuesta = false;
        destino = (JSON.parse(resultado) as { id: string }).id;
        throw new Error('Se perdió la respuesta');
      }
      return resultado;
    };
    await expect(banco(tipo, 'redis', almacen).crear({ claveIdempotencia: CLAVE })).rejects.toThrow('Se perdió la respuesta');
    const recuperado = await banco(tipo, 'redis', almacen).crear({ claveIdempotencia: CLAVE }, 2);
    expect(recuperado.id).toBe(destino);
    expect((await banco(tipo, 'redis', almacen).archivo(destino))!.bytes).toEqual(new Uint8Array([1]));
  });

  it.each(['memoria', 'redis'])('sin clave conserva creación nueva; una clave vacía se rechaza (%s)', async variante => {
    const b = banco(tipo, variante);
    expect((await b.crear()).id).not.toBe((await b.crear()).id);
    await expect(b.crear({ claveIdempotencia: '' })).rejects.toMatchObject({ codigo: 'DATOS_INVALIDOS' });
  });
});

it('lookup compartido: vuelo con cuatro datos faltantes, respuestas acumuladas y una sola corrida', async () => {
  const b = banco('caso', 'memoria');
  const c = await b.casos.crear({ tipo: 'vuelo', persona: null, pais: 'MX', relatoEscrito: 'Mi vuelo se retrasó y no me respondieron.',
    boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
  const modulo = obtenerModuloTipo('vuelo');
  expect(modulo.datosFaltantes(c).map(d => d.campo)).toEqual(['precioBoleto', 'minutosRetraso', 'causa', 'eleccion']);
  let actual = c;
  const respuestas = [{ precioBoleto: 1749 }, { minutosRetraso: 300 }, { causa: 'tecnica' as const }, { eleccion: 'reembolso' as const }];
  for (const r of respuestas) {
    actual = await b.casos.guardarDatos(c.id, { respuestas: r, versionEsperada: actual.versionDatos });
    expect(actual.corridas).toBe(0);
  }
  expect(modulo.datosFaltantes(actual)).toEqual([]);
  expect((await b.casos.iniciarCorrida(c.id)).resultado).toBe('iniciada');
  expect((await b.casos.leer(c.id))!.corridas).toBe(1);
});
