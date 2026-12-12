// Corte C4a · presentación de las pantallas de reclamo (docs/spec/v2/02-ui-responsiva.md, boceto 4, 6, 7, 8 y 20).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { EstadoCaso } from '@/contracts';
import { casoEjemplo } from '@/fakes/casoEjemplo';
import { CHIP_DE_VISTA, chipDelCaso, pasoDeVista, vistaDelCaso, type VistaCaso } from '@/components/caso/vistaCaso';
import { plazosVisibles } from '@/components/caso/plazosVisibles';
import { TRAMITE, bajadaEscalamiento } from '@/components/escalamiento/tramite';

describe('vista, chip y paso del subencabezado', () => {
  const vista = (estado: EstadoCaso, quiereResponder = false) =>
    vistaDelCaso({ caso: { estado }, hayError: false, quiereResponder });

  it('cada estado del caso abre su pantalla', () => {
    expect(vista('recibido')).toBe('equipo');
    expect(vista('procesando')).toBe('equipo');
    expect(vista('listo_para_aprobar')).toBe('aprobacion');
    expect(vista('enviado')).toBe('enviado');
    expect(vista('enviado', true)).toBe('seguimiento');
    expect(vista('toca_seguimiento')).toBe('seguimiento');
    expect(vista('escalado')).toBe('escalado');
    expect(vista('resuelto')).toBe('resuelto');
    expect(vistaDelCaso({ caso: null, hayError: false, quiereResponder: false })).toBe('cargando');
    expect(vistaDelCaso({ caso: { estado: 'procesando' }, hayError: true, quiereResponder: false })).toBe('error');
  });

  it('chips del boceto: preparación, te toca, enviado, con un problema', () => {
    const esperado: Record<VistaCaso, string | null> = {
      cargando: null, equipo: 'preparacion', aprobacion: 'te-toca', enviado: 'enviado',
      seguimiento: 'te-toca', escalado: 'te-toca', resuelto: 'resuelto', error: 'problema',
    };
    expect(CHIP_DE_VISTA).toEqual(esperado);
  });

  it('B3: mientras el equipo espera una respuesta de la persona, el chip es «Te toca a ti» y no «Con un problema»', () => {
    // Elegir el cobro: el servidor guarda la pausa como un error con pregunta.
    expect(chipDelCaso('error', true)).toBe('te-toca');
    // Datos del vuelo: la corrida todavía no parte.
    expect(chipDelCaso('equipo', true)).toBe('te-toca');
    // Un error de verdad sigue marcado como problema, y el resto no cambia.
    expect(chipDelCaso('error', false)).toBe('problema');
    for (const v of Object.keys(CHIP_DE_VISTA) as VistaCaso[]) expect(chipDelCaso(v, false)).toBe(CHIP_DE_VISTA[v]);
    for (const v of ['enviado', 'resuelto', 'cargando'] as const) expect(chipDelCaso(v, true)).toBe(CHIP_DE_VISTA[v]);
  });

  it('la barra marca el paso del boceto: equipo 2, aprobación 3, enviado 4 (terminado)', () => {
    expect(pasoDeVista('equipo')).toEqual({ actual: 1, completo: false });
    expect(pasoDeVista('error')).toEqual({ actual: 1, completo: false });
    expect(pasoDeVista('aprobacion')).toEqual({ actual: 2, completo: false });
    for (const v of ['enviado', 'seguimiento', 'escalado', 'resuelto'] as const) {
      expect(pasoDeVista(v)).toEqual({ actual: 3, completo: true });
    }
  });
});

describe('«Tus plazos»: lectura tolerante', () => {
  it('un caso sin plazos (lista vacía, o guardado antes de la v2 sin el campo) no muestra el bloque', () => {
    expect(plazosVisibles({ ...casoEjemplo, plazos: [] })).toEqual([]);
    const anterior: Record<string, unknown> = { ...casoEjemplo };
    delete anterior.plazos;
    expect(plazosVisibles(anterior)).toEqual([]);
  });

  it('un campo con otra forma, nulo o vacío no rompe nada', () => {
    for (const plazos of [null, undefined, 'x', 3, {}, [], [null], [{ titulo: '' }], [{ titulo: 'A', vence: 'mañana' }]]) {
      expect(plazosVisibles({ ...casoEjemplo, plazos })).toEqual([]);
    }
    expect(plazosVisibles(null)).toEqual([]);
  });

  it('con plazos del contrato de la función 1, muestra los que tienen fecha', () => {
    const plazos = [
      { id: 'reclamo_directo', titulo: 'Reclamar si falla', vence: '2027-01-23', desde: '2026-11-21', estado: 'por_vencer', diasRestantes: 42, norma: 'mx-art93', certeza: 'confirmada' },
      { id: 'retracto', titulo: 'Arrepentirte de la compra', vence: null, estado: 'falta_dato', diasRestantes: null, norma: 'mx-art56' },
      { id: 'garantia_ofrecida', titulo: 'Usar la garantía', vence: '2027-02-20', estado: 'vigente', diasRestantes: 70, norma: 'mx-art77', certeza: 'minimo_legal' },
    ];
    expect(plazosVisibles({ ...casoEjemplo, plazos })).toEqual([
      { clave: 'reclamo_directo', titulo: 'Reclamar si falla', vence: '2027-01-23', desde: '2026-11-21', estado: 'por_vencer', diasRestantes: 42, norma: 'mx-art93', certeza: 'confirmada' },
      { clave: 'garantia_ofrecida', titulo: 'Usar la garantía', vence: '2027-02-20', desde: null, estado: 'normal', diasRestantes: 70, norma: 'mx-art77', certeza: 'minimo_legal' },
    ]);
  });
});

describe('textos ante la autoridad', () => {
  it('México: «queja» ante Profeco; Chile: «reclamo» ante el SERNAC', () => {
    expect(TRAMITE.PROFECO.titulo).toBe('Sigamos: tu queja ante Profeco está lista');
    expect(TRAMITE.SERNAC.titulo).toBe('Sigamos: tu reclamo ante el SERNAC está listo');
  });

  it('nunca decimos que la presentamos nosotros: la presenta la persona', () => {
    const textos = [
      ...Object.values(TRAMITE).flatMap(t => Object.values(t)),
      ...(['concilianet', 'telefono_consumidor', 'sernac_portal'] as const).map(via => bajadaEscalamiento({ via }, 'Coppel')),
    ];
    for (const t of textos) {
      expect(t).not.toMatch(/presentamos|la enviamos|lo enviamos|nosotros (la|lo) presentamos/i);
    }
    expect(TRAMITE.PROFECO.yaEscrito).toContain('La presentas tú');
    expect(bajadaEscalamiento({ via: 'concilianet' }, 'Coppel')).toContain('La presentas tú');
  });

  it('las pantallas de reclamo no prometen responder «con un toque» y nombran el buzón de prueba', () => {
    const dir = 'src/components';
    const fuentes = ['PantallaEnviado.tsx', 'PantallaSeguimiento.tsx', 'PantallaEscalado.tsx', 'PantallaError.tsx', 'PantallaEquipo.tsx', 'LineaTiempo.tsx']
      .map(f => readFileSync(join(dir, f), 'utf8'))
      .concat(readdirSync(join(dir, 'caso')).map(f => readFileSync(join(dir, 'caso', f), 'utf8')))
      .join('\n');
    expect(fuentes).not.toMatch(/con un toque/i);
    // El texto del recordatorio vive en promesaCorreo.ts: solo se promete el correo si de verdad se programó (B2).
    expect(readFileSync(join(dir, 'promesaCorreo.ts'), 'utf8')).toContain('Respondes desde el correo');
    expect(readFileSync(join(dir, 'PantallaEnviado.tsx'), 'utf8')).toContain('textoRecordatorio(seguimiento)');
    expect(readFileSync(join(dir, 'PantallaEnviado.tsx'), 'utf8')).toContain('buzón de prueba');
  });
});
