import { afterEach, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/casos/[id]/route';
import { casoEjemplo, casoV2Ejemplo, crearContenedorFalso } from '@/fakes';
import { reiniciarContenedor } from '@/lib/container';
import { reiniciarEnv } from '@/lib/env';
import { instanteSeguimiento } from '@/lib/fechas';
import { moduloDefecto } from '@/services/tipos/defecto';
import { obtenerModuloTipo, registrarModuloTipo } from '@/services/tipos';

const original = obtenerModuloTipo('vuelo');
const AHORA = new Date('2026-12-12T15:00:00.000Z');
afterEach(() => { registrarModuloTipo(original); reiniciarContenedor(); reiniciarEnv(); vi.unstubAllEnvs(); });

it.each(['defecto', 'vuelo'] as const)('GET anuncia la fecha del módulo %s, la misma que el mensajero', async tipo => {
  vi.stubEnv('USE_FAKES', '1');
  vi.stubEnv('FOLLOWUP_SECONDS', '');
  reiniciarEnv();
  const caso = tipo === 'defecto' ? casoEjemplo() : casoV2Ejemplo('vuelo');
  const c = crearContenedorFalso({ ahora: () => AHORA, correoSilencioso: true });
  c.servicios.casos.leer = async () => caso;
  c.servicios.casos.leerEventos = async () => [];
  (globalThis as { __reclamoListo?: unknown }).__reclamoListo = c;
  if (tipo === 'vuelo') registrarModuloTipo({ ...moduloDefecto, tipo: 'vuelo', avisos: () => ({
    programadoPara: new Date(AHORA.getTime() + 10 * 86400_000), correo: null,
  }) });
  const respuesta = await GET(new Request(`https://ejemplo.test/api/casos/${caso.id}`), { params: Promise.resolve({ id: caso.id }) });
  expect(respuesta.status).toBe(200);
  const cuerpo = await respuesta.json();
  expect(cuerpo.seguimientoPrevisto).toBe(tipo === 'defecto'
    ? instanteSeguimiento(AHORA, 'MX').toISOString() : '2026-12-22T15:00:00.000Z');
});
