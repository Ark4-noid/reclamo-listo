import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Caso, Cobro } from '@/contracts';
import { cobroPideAlgo } from '@/components/cobros/pideAlgo';
import { SUSPENSION, avisoBuzon, loQueVimos, textoVia, tituloCobro } from '@/components/cobros/textosCobro';
import { TITULO_ENVIADO, TITULO_ENVIADO_DESTACADA } from '@/components/textos';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';

const fila = (n: number, comercio = 'Tienda Centro', monto = 1299) =>
  ({ n, fecha: '2026-12-02', comercio, comercioNormalizado: comercio.toUpperCase(), monto, moneda: 'MXN' as const });
const COBRO: Cobro = {
  movimientos: [fila(1), fila(2), fila(3, 'Cine Demo', 149)],
  anomalias: [{ tipo: 'duplicado', movimientos: [1, 2], texto: 'Filas 1, 2', confianza: 'alta' },
    { tipo: 'senalado', movimientos: [2], texto: 'Fila 2', confianza: 'media' }],
  senalados: [2], via: 'comercio', viaOrigen: 'relato', montoReclamado: 1299, limite: '2027-03-02',
};

describe('textos de la interfaz de cobros', () => {
  it('dice lo que vimos como en el boceto', () => {
    expect(tituloCobro(COBRO)).toBe('Encontramos el cobro repetido');
    expect(loQueVimos(COBRO)).toBe('Dos cobros de $1,299.00 de Tienda Centro el 2 de diciembre. Reclamamos uno.');
  });
  it('explica la vía y ofrece cambiarla', () => {
    expect(textoVia(COBRO)).toMatchObject({ titulo: 'Va al comercio', cambiar: 'No hice esa compra', nuevo: 'no' });
    const banco = textoVia({ ...COBRO, via: 'banco', viaOrigen: 'por_defecto' });
    expect(banco.titulo).toBe('Va a tu banco');
    expect(banco.texto).toMatch(/no estás seguro/);
  });
  it('el aviso del buzón de prueba nombra el destino real de cada vía', () => {
    expect(avisoBuzon(false)).toMatch(/no al comercio/);
    expect(avisoBuzon(true)).toMatch(/no a tu banco/);
  });
  it('R14: la suspensión del pago es condicional y nunca dice «deja de pagar»', () => {
    expect(SUSPENSION).toMatch(/Confírmalo al presentar tu solicitud/);
    expect(SUSPENSION).not.toMatch(/deja de pagar/i);
  });
  it('el título de enviado es uno solo: la carta al comercio usa el de ticket y vuelo', () => {
    expect(TITULO_ENVIADO).toBe('Tu carta va en camino.');
    expect(TITULO_ENVIADO).toContain(TITULO_ENVIADO_DESTACADA);
    const cobro = readFileSync('src/components/cobros/EnviadoCobro.tsx', 'utf8');
    const comun = readFileSync('src/components/PantallaEnviado.tsx', 'utf8');
    for (const fuente of [cobro, comun]) expect(fuente).toContain('TITULO_ENVIADO}');
    expect(cobro).not.toContain('Tu carta fue enviada');
    // La vía del banco no envía una carta a nadie: conserva su título propio.
    expect(cobro).toContain('Listo. Tu solicitud de aclaración está guardada.');
  });
  it('solo toma la pantalla en aprobación o cuando la corrida pregunta', () => {
    const listo = casoV2Ejemplo('cobro');
    expect(cobroPideAlgo(listo)).toBe(true);
    expect(cobroPideAlgo(casoV2Ejemplo('defecto'))).toBe(false);
    const pregunta: Caso = { ...listo, estado: 'error', carta: null, cobro: { ...COBRO, anomalias: [COBRO.anomalias[0]!] },
      error: { codigo: 'COBRO_NO_ENCONTRADO', mensaje: '¿Cuál?', agente: null } };
    expect(cobroPideAlgo(pregunta)).toBe(true);
    expect(cobroPideAlgo({ ...pregunta, error: { codigo: 'ERROR_INTERNO', mensaje: 'x', agente: null } })).toBe(false);
  });
});
