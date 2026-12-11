// Motor de la entrada única: reglas de «parte solo» (docs/spec/v2/01-flujo.md §2 y 10 R18).
import { describe, expect, it } from 'vitest';
import type { Clasificacion } from '@/contracts';
import {
  ENTRADA_INICIAL, cuentaActiva, listoParaIniciar, ofrecePlazos, opcionesTipo, reducirEntrada, tipoConfirmado, vista,
  type AccionEntrada, type ConfigEntrada, type EstadoEntrada,
} from '@/components/entrada/motorEntrada';

const CONFIG: ConfigEntrada = { suscripciones: true, plazos: true, vuelos: false, cobros: false, paisesHabilitados: ['MX'] };

const RELATO = 'Compré una pantalla y a las dos semanas dejó de encender.';

function clasif(parcial: Partial<Clasificacion> = {}): Clasificacion {
  return {
    tipo: 'boleta',
    confianza: 0.98,
    pais: 'MX',
    paisOrigen: 'documento',
    senales: ['Moneda MXN'],
    resumen: 'Ticket de Tienda Centro por $8,999.00',
    ...parcial,
  };
}

function correr(acciones: AccionEntrada[], config = CONFIG, desde = ENTRADA_INICIAL): EstadoEntrada {
  return acciones.reduce((e, a) => reducirEntrada(e, a, config), desde);
}

const elegir: AccionEntrada = { tipo: 'foto_elegida', turno: 1 };
const leer = (c: Partial<Clasificacion> = {}, turno = 1): AccionEntrada => ({ tipo: 'foto_leida', turno, entradaId: 'e1', clasificacion: clasif(c) });
const detener: AccionEntrada = { tipo: 'nota', lista: true };

describe('Entrada única · parte solo', () => {
  it('EV-05 · al detener con la foto ya clasificada empieza la cuenta', () => {
    const e = correr([elegir, leer(), detener]);
    expect(e.disparo).toBe('cuenta');
    expect(cuentaActiva(e, CONFIG)).toBe(true);
    const fin = reducirEntrada(e, { tipo: 'cuenta_terminada' }, CONFIG);
    expect(fin.iniciando).toBe(true);
  });

  it('EV-06 · «Deshacer» cancela sin iniciar y deja la foto y la nota', () => {
    const e = correr([elegir, leer(), detener, { tipo: 'deshacer' }]);
    expect(e.disparo).toBe('ninguno');
    expect(e.iniciando).toBe(false);
    expect(e.foto.fase).toBe('leida');
    expect(e.tieneNota).toBe(true);
    // Una cuenta que termina tarde, ya deshecha, no inicia nada.
    expect(reducirEntrada(e, { tipo: 'cuenta_terminada' }, CONFIG).iniciando).toBe(false);
    // Queda el botón: «Hacer mi reclamo» sigue disponible.
    expect(listoParaIniciar(e, CONFIG)).toBe(true);
  });

  it('EV-07 · con relato escrito no hay cuenta: parte solo al tocar el botón', () => {
    const e = correr([elegir, leer(), { tipo: 'relato', texto: RELATO }]);
    expect(e.disparo).toBe('ninguno');
    expect(listoParaIniciar(e, CONFIG)).toBe(true);
    expect(reducirEntrada(e, { tipo: 'pedir_inicio' }, CONFIG).iniciando).toBe(true);
  });

  it('el relato escrito antes que la foto tampoco dispara al llegar la clasificación', () => {
    const e = correr([{ tipo: 'relato', texto: RELATO }, elegir, leer()]);
    expect(e.disparo).toBe('ninguno');
  });

  it('sin relato el botón no inicia un reclamo', () => {
    const e = correr([elegir, leer(), { tipo: 'pedir_inicio' }]);
    expect(e.iniciando).toBe(false);
  });

  it('la nota termina antes de la clasificación: espera y parte al llegar con certeza', () => {
    const e = correr([elegir, detener]);
    expect(e.disparo).toBe('esperando');
    expect(cuentaActiva(e, CONFIG)).toBe(false);
    expect(reducirEntrada(e, leer(), CONFIG).disparo).toBe('cuenta');
  });

  it('«Deshacer» mientras se lee la foto: una suscripción que llega después no inicia nada', () => {
    const e = correr([elegir, detener, { tipo: 'deshacer' }, leer({ tipo: 'suscripcion', confianza: 0.98 })]);
    expect(e.foto.fase).toBe('leida');
    expect(e.disparo).toBe('ninguno');
    expect(cuentaActiva(e, CONFIG)).toBe(false);
    expect(reducirEntrada(e, { tipo: 'cuenta_terminada' }, CONFIG).iniciando).toBe(false);
    // Sigue cuando la persona quiere: el botón inicia.
    expect(reducirEntrada(e, { tipo: 'pedir_inicio' }, CONFIG).iniciando).toBe(true);
  });

  it('«Deshacer» mientras se lee la foto: un ticket tardío tampoco cuenta; grabar otra nota sí', () => {
    const e = correr([elegir, detener, { tipo: 'deshacer' }, leer()]);
    expect(e.disparo).toBe('ninguno');
    const otraNota = correr([{ tipo: 'nota', lista: false }, detener], CONFIG, e);
    expect(otraNota.disparo).toBe('cuenta');
  });

  it('una foto nueva después de «Deshacer» vuelve a partir sola', () => {
    const e = correr([elegir, detener, { tipo: 'deshacer' }, { tipo: 'foto_elegida', turno: 2 }, leer({ tipo: 'suscripcion' }, 2)]);
    expect(e.disparo).toBe('cuenta');
  });

  it('EV-130 · clasificación tardía con confianza 0,5: no hay cuenta y aparece la pregunta', () => {
    const e = correr([elegir, detener, leer({ confianza: 0.5 })]);
    expect(e.disparo).toBe('ninguno');
    expect(cuentaActiva(e, CONFIG)).toBe(false);
    expect(vista(e, CONFIG)).toBe('pregunta');
    expect(tipoConfirmado(e, CONFIG)).toBeNull();
  });

  it('EV-131 · «No es eso» durante la cuenta la cancela y nada se inicia', () => {
    const e = correr([elegir, leer(), detener, { tipo: 'no_es_eso' }]);
    expect(e.disparo).toBe('ninguno');
    expect(cuentaActiva(e, CONFIG)).toBe(false);
    expect(vista(e, CONFIG)).toBe('pregunta');
    expect(reducirEntrada(e, { tipo: 'cuenta_terminada' }, CONFIG).iniciando).toBe(false);
  });

  it('elegir el tipo a mano con nota lista parte con la cuenta', () => {
    const e = correr([elegir, leer({ tipo: 'otro', confianza: 0 }), detener]);
    expect(e.disparo).toBe('ninguno');
    const elegido = reducirEntrada(e, { tipo: 'elegir_tipo', elegido: 'boleta' }, CONFIG);
    expect(tipoConfirmado(elegido, CONFIG)).toBe('boleta');
    expect(elegido.disparo).toBe('cuenta');
  });

  it('borrar la nota o cambiar la foto durante la cuenta la cancela', () => {
    const contando = correr([elegir, leer(), detener]);
    expect(reducirEntrada(contando, { tipo: 'nota', lista: false }, CONFIG).disparo).toBe('ninguno');
    const otra = reducirEntrada(contando, { tipo: 'foto_elegida', turno: 2 }, CONFIG);
    expect(otra.disparo).toBe('ninguno');
    expect(cuentaActiva(otra, CONFIG)).toBe(false);
  });

  it('una lectura de una foto anterior no pisa la nueva', () => {
    const e = correr([elegir, { tipo: 'foto_elegida', turno: 2 }, leer({}, 1)]);
    expect(e.foto.fase).toBe('subiendo');
  });

  it('EV-04 · una suscripción parte sola con la clasificación, sin relato', () => {
    const e = correr([elegir, leer({ tipo: 'suscripcion', resumen: 'Suscripción de Cine Demo' })]);
    expect(e.disparo).toBe('cuenta');
    expect(cuentaActiva(e, CONFIG)).toBe(true);
  });

  it('una suscripción con la bandera apagada se trata como documento desconocido', () => {
    const config = { ...CONFIG, suscripciones: false };
    const e = correr([elegir, leer({ tipo: 'suscripcion' })], config);
    expect(e.disparo).toBe('ninguno');
    expect(vista(e, config)).toBe('pregunta');
  });

  it('ENTRADA_VENCIDA: la foto se pide de nuevo y nada queda iniciando', () => {
    const e = correr([elegir, leer(), detener, { tipo: 'cuenta_terminada' }, { tipo: 'foto_vencida', mensaje: 'Tu foto ya no está. Súbela otra vez.' }]);
    expect(e.iniciando).toBe(false);
    expect(e.foto).toMatchObject({ fase: 'error', mensaje: 'Tu foto ya no está. Súbela otra vez.' });
    expect(e.tieneNota).toBe(true);
  });
});

describe('Entrada única · «¿Qué es esta foto?»', () => {
  it('EV-08 · una foto que no es documento lleva a la pregunta; solo caminos con bandera', () => {
    const e = correr([elegir, leer({ tipo: 'otro', confianza: 0.1, resumen: 'No pudimos reconocer el documento' })]);
    expect(vista(e, CONFIG)).toBe('pregunta');
    expect(opcionesTipo(CONFIG)).toEqual(['boleta', 'suscripcion']);
    expect(opcionesTipo({ ...CONFIG, vuelos: true, cobros: true })).toEqual(['boleta', 'suscripcion', 'pase_abordar', 'estado_cuenta']);
    expect(opcionesTipo({ ...CONFIG, suscripciones: false })).toEqual(['boleta']);
  });

  it('EV-132 · con VUELOS apagada el pase de abordar no se ofrece ni se acepta', () => {
    expect(opcionesTipo(CONFIG)).not.toContain('pase_abordar');
    const e = correr([elegir, leer({ tipo: 'otro', confianza: 0 }), { tipo: 'elegir_tipo', elegido: 'pase_abordar' }]);
    expect(e.tipoElegido).toBeNull();
    expect(vista(e, CONFIG)).toBe('pregunta');
    // Un pase leído con certeza pero con VUELOS apagada también pregunta.
    expect(vista(correr([elegir, leer({ tipo: 'pase_abordar' })]), CONFIG)).toBe('pregunta');
  });

  it('«Ninguna de estas» lleva a «No reconocemos este documento» y «Subir otra foto» vuelve al inicio', () => {
    const e = correr([elegir, leer({ tipo: 'otro', confianza: 0 }), { tipo: 'ninguno' }]);
    expect(vista(e, CONFIG)).toBe('no_reconocido');
    expect(listoParaIniciar(e, CONFIG)).toBe(false);
    const otra = reducirEntrada(e, { tipo: 'subir_otra' }, CONFIG);
    expect(otra.foto.fase).toBe('vacia');
    expect(vista(otra, CONFIG)).toBe('inicio');
  });

  it('EV-133 · un documento chileno muestra el país no habilitado y nada se inicia', () => {
    const e = correr([elegir, leer({ pais: 'CL' }), detener]);
    expect(vista(e, CONFIG)).toBe('pais');
    expect(e.disparo).toBe('ninguno');
    expect(listoParaIniciar(e, CONFIG)).toBe(false);
    expect(reducirEntrada(e, { tipo: 'pedir_inicio' }, CONFIG).iniciando).toBe(false);
    // Si la detección falló, la persona puede decir que compró en México; no parte por sorpresa.
    const corregido = reducirEntrada(e, { tipo: 'compre_en_mexico' }, CONFIG);
    expect(vista(corregido, CONFIG)).toBe('inicio');
    expect(corregido.disparo).toBe('ninguno');
    expect(listoParaIniciar(corregido, CONFIG)).toBe(true);
  });

  it('con Chile habilitado el documento chileno sigue', () => {
    const config = { ...CONFIG, paisesHabilitados: ['MX', 'CL'] as const };
    expect(vista(correr([elegir, leer({ pais: 'CL' })], config), config)).toBe('inicio');
  });
});

describe('Entrada única · «Solo guardar mis plazos»', () => {
  it('se ofrece solo con PLAZOS y un ticket confirmado, sin pedir relato', () => {
    const e = correr([elegir, leer()]);
    expect(ofrecePlazos(e, CONFIG)).toBe(true);
    expect(ofrecePlazos(e, { ...CONFIG, plazos: false })).toBe(false);
    expect(reducirEntrada(e, { tipo: 'pedir_inicio', modo: 'plazos' }, CONFIG).iniciando).toBe(true);
    expect(ofrecePlazos(correr([elegir, leer({ tipo: 'suscripcion' })]), CONFIG)).toBe(false);
  });
});
