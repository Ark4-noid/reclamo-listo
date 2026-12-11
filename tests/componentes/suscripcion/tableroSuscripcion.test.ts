import { describe, expect, it } from 'vitest';
import type { EventoCaso, EventoNuevo } from '@/contracts';
import {
  AGENTES_SUSCRIPCION, OFICIO_SUSCRIPCION, datosDe, resumenDe, rotuloDe, tableroSuscripcion,
} from '@/components/suscripcion/tableroSuscripcion';
import { eventosSuscripcionEjemplo } from '@/fakes';

const conSeq = (nuevos: EventoNuevo[], runId = 'run_s'): EventoCaso[] =>
  nuevos.map((e, i) => ({ ...e, seq: i + 1, ts: '2026-12-12T15:00:00.000Z', runId }) as EventoCaso);

const SECUENCIA = conSeq(eventosSuscripcionEjemplo());

describe('tableroSuscripcion', () => {
  it('con la secuencia de este trámite deja las cuatro tarjetas en listo', () => {
    const { etapas, tablero } = tableroSuscripcion(SECUENCIA, 'run_s');
    for (const agente of AGENTES_SUSCRIPCION) expect(tablero.tarjetas[agente].estado).toBe('listo');
    expect(tablero.terminado).toBe(true);
    expect(etapas.map(e => [e.id, e.estado, e.tarjetas.map(t => t.agente)])).toEqual([
      ['leer', 'cerrada', ['lector']],
      ['buscar', 'cerrada', ['detective']],
      ['escribir', 'cerrada', ['redactor', 'revisor']],
    ]);
  });

  it('las tarjetas que no son de este trámite no aparecen en ninguna etapa', () => {
    const { etapas, tablero } = tableroSuscripcion(SECUENCIA, 'run_s');
    const pintadas = etapas.flatMap(e => e.tarjetas.map(t => t.agente));
    expect(pintadas).toEqual(['lector', 'detective', 'redactor', 'revisor']);
    expect(tablero.tarjetas.escucha.estado).toBe('espera');
    expect(tablero.tarjetas.derechos.estado).toBe('espera');
  });

  it('las etapas avanzan de a una: Leer no espera a una pareja para cerrarse', () => {
    const hasta = (n: number) => tableroSuscripcion(SECUENCIA.slice(0, n), 'run_s').etapas.map(e => e.estado);
    expect(hasta(0)).toEqual(['pendiente', 'pendiente', 'pendiente']);
    expect(hasta(2)).toEqual(['activa', 'pendiente', 'pendiente']);        // inicio del Lector
    expect(hasta(4)).toEqual(['cerrada', 'pendiente', 'pendiente']);       // resultado del Lector
    expect(hasta(6)).toEqual(['cerrada', 'activa', 'pendiente']);          // inicio del Detective
    expect(hasta(11)).toEqual(['cerrada', 'cerrada', 'activa']);           // inicio del Redactor
    expect(hasta(13)).toEqual(['cerrada', 'cerrada', 'activa']);           // Redactor listo, falta el Revisor
    expect(hasta(SECUENCIA.length)).toEqual(['cerrada', 'cerrada', 'cerrada']);
  });

  it('saca el rótulo de cada tarjeta y lo deja fuera de los datos y del resumen', () => {
    const { tablero } = tableroSuscripcion(SECUENCIA, 'run_s');
    expect(rotuloDe(tablero.tarjetas.lector)).toBeNull();
    expect(rotuloDe(tablero.tarjetas.detective)).toBe('Servicio de demostración');
    expect(rotuloDe(tablero.tarjetas.redactor)).toBe('Solicitud estándar');
    expect(rotuloDe(tablero.tarjetas.revisor)).toBe('Por reglas');
    expect(datosDe(tablero.tarjetas.detective).map(d => d.etiqueta)).toEqual(['Página', 'Pasos', 'Descarté']);
    expect(resumenDe(tablero.tarjetas.lector)).toBe('Cine Demo · Estándar · $149.00 MXN · 7 días desde el 12 dic');
    expect(resumenDe(tablero.tarjetas.redactor)).toBe('Solicitud lista'); // solo traía el rótulo
    expect(resumenDe(tablero.tarjetas.revisor)).toBe('coinciden con tu captura · Sin datos de pago');
  });

  it('los traspasos del Coordinador quedan para el historial', () => {
    const { tablero } = tableroSuscripcion(SECUENCIA, 'run_s');
    expect(tablero.traspasos.map(t => `${t.de}→${t.para}`)).toEqual(['coordinador→detective', 'coordinador→redactor']);
    expect(tablero.traspasos[0]?.texto).toContain('te cobran el 19');
  });

  it('los eventos de otra corrida no cuentan', () => {
    const { tablero } = tableroSuscripcion(conSeq(eventosSuscripcionEjemplo(), 'run_vieja'), 'run_s');
    expect(tablero.tarjetas.lector.estado).toBe('espera');
  });

  it('cada agente del trámite tiene su oficio', () => {
    expect(OFICIO_SUSCRIPCION).toEqual({
      lector: 'Lee tu correo de bienvenida',
      detective: 'Encuentra dónde se cancela',
      redactor: 'Arma tu solicitud',
      revisor: 'Comprueba los datos',
    });
  });
});
