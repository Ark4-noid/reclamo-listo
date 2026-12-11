import { describe, expect, it, vi } from 'vitest';
import { casoEjemploEnviado, crearRepositorioMemoria, crearRepositorioSuscripcionesMemoria, resultadoEjemplo, suscripcionEjemplo } from '@/fakes';
import { crearRepositorioRedis } from '@/services/repositorioRedis';
import { crearRepositorioSuscripciones } from '@/services/suscripciones/repositorio';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';

const T0 = Date.parse('2026-12-12T15:00:00.000Z');
const persona = { nombre: 'Mariana Torres', correo: 'mariana@example.com' };

describe.each(['memoria', 'redis'])('R2: lectura sin efectos (%s)', variante => {
  it('EV-105: cien lecturas con seguimiento vencido no cambian el registro ni escriben', async () => {
    const ahora = () => new Date(T0);
    const almacen = crearAlmacenMemoria(ahora);
    const repo = variante === 'redis' ? crearRepositorioRedis(almacen, { ahora }) : crearRepositorioMemoria({ ahora });
    const c = await repo.crear({ persona, pais: 'MX', relatoEscrito: 'Mi pantalla dejó de funcionar.', boleta: { mime: 'image/png', bytes: new Uint8Array([1]) }, audio: null });
    const inicio = await repo.iniciarCorrida(c.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    await repo.cerrarCorrida(c.id, inicio.runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo() });
    const enviado = casoEjemploEnviado();
    await repo.guardar(c.id, { envio: enviado.envio, seguimiento: { ...enviado.seguimiento!, programadoPara: new Date(T0 - 1000).toISOString() } });
    await repo.guardar(c.id, { estado: 'enviado' });
    const crudo = await almacen.get(`caso:${c.id}`);
    const ejecutar = vi.spyOn(almacen, 'ejecutar');
    const antes = await repo.leerSinEfectos(c.id);
    for (let i = 0; i < 100; i++) expect(await repo.leerSinEfectos(c.id)).toEqual(antes);
    expect(antes!.estado).toBe('enviado');
    expect(await almacen.get(`caso:${c.id}`)).toBe(crudo);
    expect(ejecutar).not.toHaveBeenCalled();
    expect((await repo.leer(c.id))!.estado).toBe('toca_seguimiento');
  });

  it('suscripciones con aviso vencido se mantienen vigilando en la lectura pura', async () => {
    const ahora = () => new Date(T0);
    const almacen = crearAlmacenMemoria(ahora);
    const repo = variante === 'redis' ? crearRepositorioSuscripciones(almacen, { ahora }) : crearRepositorioSuscripcionesMemoria({ ahora });
    const s = await repo.crear({ persona, captura: { mime: 'image/png', bytes: new Uint8Array([1]) } });
    const inicio = await repo.iniciarCorrida(s.id);
    if (inicio.resultado !== 'iniciada') throw new Error('No inició');
    const ejemplo = suscripcionEjemplo();
    await repo.cerrarCorrida(s.id, inicio.runId, { estado: 'vigilando', cambios: {
      datos: ejemplo.datos, lectura: ejemplo.lectura, canal: ejemplo.canal, solicitud: ejemplo.solicitud,
      aviso: { ...ejemplo.aviso!, instante: new Date(T0 - 1000).toISOString() },
    } });
    const crudo = await almacen.get(`sus:${s.id}`);
    const ejecutar = vi.spyOn(almacen, 'ejecutar');
    for (let i = 0; i < 100; i++) expect((await repo.leerSinEfectos(s.id))!.estado).toBe('vigilando');
    expect(await almacen.get(`sus:${s.id}`)).toBe(crudo);
    expect(ejecutar).not.toHaveBeenCalled();
    expect((await repo.leer(s.id))!.estado).toBe('toca_decidir');
    expect(await repo.leerSinEfectos('no-existe')).toBeNull();
  });
});
