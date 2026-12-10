import { describe, expect, it } from 'vitest';
import type { EventoCaso, EventoNuevo } from '@/contracts';
import {
  aplicarEvento, estadoEtapa, parejaALaVez, reducirEventos, resumenTarjeta, tableroInicial,
} from '@/components/reductorEventos';
import { eventosEjemplo } from '@/fakes';

const RUN = 'run_a';

/** Pone seq, ts y runId como lo hace el repositorio. */
function numerar(nuevos: EventoNuevo[], runId = RUN, desde = 1): EventoCaso[] {
  return nuevos.map((e, i) => ({ ...e, seq: desde + i, ts: '2026-12-12T15:00:00.000Z', runId }) as EventoCaso);
}

const ejemplo = numerar(eventosEjemplo());

/** Los eventos del ejemplo hasta el primero que cumple la condición, incluido. */
function hasta(condicion: (e: EventoCaso) => boolean): EventoCaso[] {
  const i = ejemplo.findIndex(condicion);
  if (i < 0) throw new Error('El ejemplo no trae ese evento');
  return ejemplo.slice(0, i + 1);
}

describe('reducirEventos — secuencia de ejemplo', () => {
  it('deja las seis tarjetas listas, con sus pasos y resultados reales', () => {
    const t = reducirEventos(ejemplo, RUN);

    expect(Object.values(t.tarjetas).map(c => c.estado)).toEqual(Array(6).fill('listo'));
    expect(t.terminado).toBe(true);
    expect(t.error).toBeNull();

    expect(t.tarjetas.lector.pasos.map(p => p.herramienta)).toEqual(['ver_imagen']);
    expect(t.tarjetas.lector.resultado).toEqual({
      texto: 'Ticket leído',
      datos: [
        { etiqueta: 'Tienda', valor: 'Coppel' },
        { etiqueta: 'Fecha', valor: '21 nov 2026' },
        { etiqueta: 'Total', valor: '$8,999.00 MXN' },
      ],
    });
    expect(t.tarjetas.escucha.pasos).toEqual([]);
    expect(t.tarjetas.escucha.resultado?.texto).toBe('Entendí tu problema');

    expect(t.tarjetas.derechos.pasos.map(p => p.herramienta)).toEqual(['consultar_ley', 'calcular_plazo']);
    expect(t.tarjetas.detective.pasos.map(p => p.herramienta)).toEqual(['buscar_web', 'leer_pagina']);
    expect(t.tarjetas.detective.pasos[1]?.enlace).toBe('https://centrodeayuda.coppel.com/s/');
    expect(t.tarjetas.detective.pasos[0]?.texto).toBe('Buscando en coppel.com: atención a clientes');

    expect(t.tarjetas.redactor.resultado?.texto).toBe('Carta lista');
    expect(t.tarjetas.revisor.pasos.map(p => p.herramienta)).toEqual(['validar']);
    expect(t.tarjetas.revisor.resultado?.texto).toBe('Carta aprobada');
  });

  it('guarda los traspasos en orden', () => {
    const t = reducirEventos(ejemplo, RUN);
    expect(t.traspasos.map(m => `${m.de}>${m.para}`)).toEqual([
      'coordinador>derechos', 'coordinador>detective', 'derechos>redactor',
    ]);
    expect(t.traspasos.every(m => !m.devuelta)).toBe(true);
    expect(t.traspasos[1]?.texto).toBe('Necesito el canal oficial de reclamos de Coppel.');
  });

  it('cierra las tres etapas al terminar', () => {
    const t = reducirEventos(ejemplo, RUN);
    expect(['entender', 'investigar', 'escribir'].map(id => estadoEtapa(t, id as 'entender'))).toEqual(['cerrada', 'cerrada', 'cerrada']);
  });

  it('muestra a Lector y Escucha trabajando a la vez', () => {
    const t = reducirEventos(hasta(e => e.tipo === 'agente.inicio' && e.agente === 'escucha'), RUN);
    expect(t.tarjetas.lector.estado).toBe('trabajando');
    expect(t.tarjetas.lector.actividad).toBe('Leyendo tu ticket');
    expect(t.tarjetas.escucha.estado).toBe('trabajando');
    expect(parejaALaVez(t, 'entender')).toBe(true);
    expect(estadoEtapa(t, 'entender')).toBe('activa');
    expect(estadoEtapa(t, 'investigar')).toBe('pendiente');
    expect(estadoEtapa(t, 'escribir')).toBe('pendiente');
  });

  it('muestra a Derechos y Detective trabajando a la vez, con la primera etapa cerrada', () => {
    const t = reducirEventos(hasta(e => e.tipo === 'agente.inicio' && e.agente === 'detective'), RUN);
    expect(estadoEtapa(t, 'entender')).toBe('cerrada');
    expect(estadoEtapa(t, 'investigar')).toBe('activa');
    expect(parejaALaVez(t, 'investigar')).toBe(true);
    expect(estadoEtapa(t, 'escribir')).toBe('pendiente');
    expect(t.tarjetas.redactor.estado).toBe('espera');
  });

  it('mantiene abierta la etapa de escribir mientras el Revisor no termina', () => {
    const t = reducirEventos(hasta(e => e.tipo === 'agente.resultado' && e.agente === 'redactor'), RUN);
    expect(t.tarjetas.redactor.estado).toBe('listo');
    expect(t.tarjetas.revisor.estado).toBe('espera');
    expect(estadoEtapa(t, 'escribir')).toBe('activa');
    expect(parejaALaVez(t, 'escribir')).toBe(false);
  });

  it('resume cada tarjeta en una línea', () => {
    const t = reducirEventos(ejemplo, RUN);
    expect(resumenTarjeta(t.tarjetas.lector)).toBe('Coppel · 21 nov 2026 · $8,999.00 MXN');
    expect(resumenTarjeta(t.tarjetas.redactor)).toBe('Carta lista');
    expect(resumenTarjeta(tableroInicial().tarjetas.lector)).toBe('');
  });
});

describe('reducirEventos — eventos que no deben romper', () => {
  it('ignora los eventos repetidos', () => {
    const una = reducirEventos(ejemplo, RUN);
    expect(reducirEventos([...ejemplo, ...ejemplo], RUN)).toEqual(una);

    const duplicados = ejemplo.flatMap(e => [e, e]);
    expect(reducirEventos(duplicados, RUN)).toEqual(una);
    expect(reducirEventos(duplicados, RUN).tarjetas.derechos.pasos).toHaveLength(2);
  });

  it('ignora los eventos de otra corrida', () => {
    const ajenos = numerar([
      { tipo: 'agente.inicio', agente: 'redactor', texto: 'De otra corrida' },
      { tipo: 'agente.error', agente: 'lector', texto: 'De otra corrida', seRecupera: false },
      { tipo: 'caso.error', codigo: 'ERROR_INTERNO', texto: 'De otra corrida' },
    ], 'run_vieja', 100);
    const mezclados = [...ajenos, ...ejemplo.slice(0, 5), ...ajenos, ...ejemplo.slice(5), ...ajenos];
    expect(reducirEventos(mezclados, RUN)).toEqual(reducirEventos(ejemplo, RUN));
  });

  it('sin corrida indicada, toma la del primer evento', () => {
    const ajeno = numerar([{ tipo: 'agente.inicio', agente: 'revisor', texto: 'De otra corrida' }], 'run_b', 3)[0]!;
    const t = reducirEventos([...ejemplo.slice(0, 2), ajeno]);
    expect(t.runId).toBe(RUN);
    expect(t.tarjetas.revisor.estado).toBe('espera');
  });

  it('no cambia nada después del cierre', () => {
    const t = reducirEventos(ejemplo, RUN);
    const tardio = numerar([{ tipo: 'agente.inicio', agente: 'lector', texto: 'Tarde' }], RUN, 999)[0]!;
    expect(aplicarEvento(t, tardio)).toBe(t);
  });

  it('no modifica el tablero que recibe', () => {
    const antes = tableroInicial(RUN);
    const copia = structuredClone(antes);
    aplicarEvento(antes, ejemplo[1]!);
    expect(antes).toEqual(copia);
  });
});

describe('reducirEventos — devolución del Revisor', () => {
  const previos = hasta(e => e.tipo === 'agente.paso' && e.agente === 'revisor');
  const devolucion = numerar([
    { tipo: 'agente.resultado', agente: 'revisor', texto: 'Carta devuelta', datos: [{ etiqueta: 'Motivo', valor: 'tono' }] },
    { tipo: 'agente.mensaje', de: 'revisor', para: 'redactor', texto: 'Quita la palabra «exijo» y pide el cambio con respeto.' },
    { tipo: 'agente.paso', agente: 'redactor', texto: 'Corrigiendo la carta', herramienta: 'escribir', enlace: null },
  ], RUN, previos.length + 1);

  it('marca el traspaso como devuelto y pone al Redactor a trabajar otra vez', () => {
    const t = reducirEventos([...previos, ...devolucion.slice(0, 2)], RUN);
    expect(t.traspasos.at(-1)).toMatchObject({ de: 'revisor', para: 'redactor', devuelta: true });
    expect(t.tarjetas.redactor.estado).toBe('trabajando');
    expect(estadoEtapa(t, 'escribir')).toBe('activa');
  });

  it('con el segundo resultado, el Redactor vuelve a quedar listo', () => {
    const cierre = numerar([
      { tipo: 'agente.resultado', agente: 'redactor', texto: 'Carta corregida', datos: [] },
      { tipo: 'agente.resultado', agente: 'revisor', texto: 'Carta aprobada', datos: [] },
      { tipo: 'caso.estado', estado: 'listo_para_aprobar' },
      { tipo: 'caso.listo' },
    ], RUN, previos.length + devolucion.length + 1);
    const t = reducirEventos([...previos, ...devolucion, ...cierre], RUN);
    expect(t.tarjetas.redactor.estado).toBe('listo');
    expect(t.tarjetas.redactor.resultado?.texto).toBe('Carta corregida');
    expect(t.tarjetas.redactor.pasos.map(p => p.texto)).toEqual(['Corrigiendo la carta']);
    expect(t.tarjetas.revisor.resultado?.texto).toBe('Carta aprobada');
    expect(t.traspasos.filter(m => m.devuelta)).toHaveLength(1);
  });
});

describe('reducirEventos — errores', () => {
  const inicio = hasta(e => e.tipo === 'agente.inicio' && e.agente === 'detective');

  it('un error que se recupera deja el aviso y el flujo sigue', () => {
    const eventos = numerar([
      { tipo: 'agente.error', agente: 'detective', texto: 'No pude buscar en internet. Uso nuestro directorio.', seRecupera: true },
      { tipo: 'agente.paso', agente: 'detective', texto: 'Buscando a Coppel en el directorio', herramienta: 'directorio', enlace: null },
      { tipo: 'agente.resultado', agente: 'detective', texto: 'Canal del directorio', datos: [{ etiqueta: 'Correo', valor: 'atencion@coppel.com' }] },
    ], RUN, inicio.length + 1);

    const conAviso = reducirEventos([...inicio, eventos[0]!], RUN);
    expect(conAviso.tarjetas.detective.estado).toBe('trabajando');
    expect(conAviso.tarjetas.detective.aviso).toBe('No pude buscar en internet. Uso nuestro directorio.');

    const final = reducirEventos([...inicio, ...eventos], RUN);
    expect(final.tarjetas.detective.estado).toBe('listo');
    expect(final.tarjetas.detective.aviso).toBe('No pude buscar en internet. Uso nuestro directorio.');
    expect(final.error).toBeNull();
  });

  it('un error que no se recupera deja la tarjeta con un problema y guarda el motivo', () => {
    const lectorYEscucha = hasta(e => e.tipo === 'agente.inicio' && e.agente === 'escucha');
    const eventos = numerar([
      { tipo: 'agente.error', agente: 'lector', texto: 'No pude leer el ticket.', seRecupera: false },
      { tipo: 'caso.error', codigo: 'BOLETA_ILEGIBLE', texto: 'No pudimos leer el ticket. Sácale otra foto, con luz y de frente.' },
    ], RUN, lectorYEscucha.length + 1);
    const t = reducirEventos([...lectorYEscucha, ...eventos], RUN);

    expect(t.tarjetas.lector.estado).toBe('problema');
    expect(t.tarjetas.lector.aviso).toBe('No pude leer el ticket.');
    expect(t.tarjetas.escucha.estado).toBe('espera');
    expect(t.terminado).toBe(true);
    expect(t.error).toEqual({ codigo: 'BOLETA_ILEGIBLE', texto: 'No pudimos leer el ticket. Sácale otra foto, con luz y de frente.' });
    expect(estadoEtapa(t, 'investigar')).toBe('pendiente');
  });

  it('si el caso falla sin aviso de ningún agente, quien trabajaba queda con un problema', () => {
    const error = numerar([{ tipo: 'caso.error', codigo: 'TIEMPO_AGOTADO', texto: 'Nos demoramos más de la cuenta. Inténtalo de nuevo.' }], RUN, inicio.length + 1);
    const t = reducirEventos([...inicio, ...error], RUN);
    expect(t.tarjetas.derechos.estado).toBe('problema');
    expect(t.tarjetas.detective.estado).toBe('problema');
    expect(t.tarjetas.lector.estado).toBe('listo');
    expect(estadoEtapa(t, 'entender')).toBe('cerrada');
    expect(estadoEtapa(t, 'investigar')).toBe('cerrada');
    expect(estadoEtapa(t, 'escribir')).toBe('pendiente');
  });

  it('los eventos del coordinador no rompen: no tiene tarjeta', () => {
    const eventos = numerar([
      { tipo: 'agente.inicio', agente: 'coordinador', texto: 'Ordenando los datos' },
      { tipo: 'agente.paso', agente: 'coordinador', texto: 'Cruzando el relato con el ticket', herramienta: null, enlace: null },
      { tipo: 'agente.resultado', agente: 'coordinador', texto: 'Datos listos', datos: [] },
    ]);
    const t = reducirEventos(eventos, RUN);
    expect(t.ultimoSeq).toBe(3);
    expect(Object.values(t.tarjetas).every(c => c.estado === 'espera')).toBe(true);
  });
});
