import { describe, expect, it } from 'vitest';
import { AnalisisDerecho, NormaId, type Hechos } from '@/contracts';
import { HECHOS, HOY_DEMO } from '@/fakes/casoEjemplo';
import {
  BASE_MX, DIRECTORIO, PROFECO, analisisPorReglas, buscarTienda, motivoNoPermitida,
  normaPorId, normasDe, normasPermitidas, plazo,
} from '@/legal';

const hechos = (cambios: Partial<Hechos> = {}): Hechos => ({ ...HECHOS, ...cambios });
const ids = (lista: { id: string }[]) => lista.map(n => n.id);

describe('base legal de México', () => {
  it('tiene las siete normas de México del contrato, todas con fuente', () => {
    // Esta base conserva el MVP; los ids v2 se implementan en L0/C7/C8/C9.
    const esperadas: NormaId[] = ['mx-art7', 'mx-art77', 'mx-art79', 'mx-art82', 'mx-art92', 'mx-art92ter', 'mx-art93'];
    expect(ids(normasDe('MX')).sort()).toEqual([...esperadas].sort());
    expect(esperadas).toHaveLength(7);
    for (const n of BASE_MX) {
      expect(n.pais).toBe('MX');
      expect(n.fuenteUrl).toBe('https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf');
      expect(n.verificadoEl).toBe('2026-12-10');
      expect(n.cita).toBe(`${n.articulo} de la Ley Federal de Protección al Consumidor`);
      expect(n.resumen.length).toBeGreaterThan(20);
      expect(n.cuandoUsar.length).toBeGreaterThan(10);
    }
  });

  it('Chile no está construido: no entrega normas', () => {
    expect(normasDe('CL')).toEqual([]);
    expect(normaPorId('cl-art20')).toBeNull();
  });

  it('mx-art77 exige que conste la garantía', () => {
    expect(normaPorId('mx-art77')?.requiere).toBe('garantia_ofrecida');
    expect(ids(normasPermitidas(hechos({ ofrecidoConGarantia: null }), 'revisar_garantia'))).not.toContain('mx-art77');
    expect(ids(normasPermitidas(hechos({ ofrecidoConGarantia: false }), 'revisar_garantia'))).not.toContain('mx-art77');
    expect(ids(normasPermitidas(hechos({ ofrecidoConGarantia: true }), 'revisar_garantia'))).toContain('mx-art77');
    expect(motivoNoPermitida('mx-art77', hechos(), 'revisar_garantia')).toMatch(/garantía/);
  });

  it('mx-art92 y mx-art93 no se admiten en revisar_garantia', () => {
    const permitidas = ids(normasPermitidas(hechos({ ofrecidoConGarantia: true }), 'revisar_garantia'));
    expect(permitidas).not.toContain('mx-art92');
    expect(permitidas).not.toContain('mx-art93');
    expect(permitidas).not.toContain('mx-art92ter');
    expect(permitidas).toEqual(expect.arrayContaining(['mx-art82', 'mx-art79']));
    expect(motivoNoPermitida('mx-art93', hechos(), 'revisar_garantia')).toMatch(/revisar_garantia/);
  });

  it('dentro_de_plazo admite los arts. 82, 92, 93 y 92 TER; el 7 solo si el producto es distinto de lo ofrecido', () => {
    expect(ids(normasPermitidas(hechos(), 'dentro_de_plazo'))).toEqual(['mx-art82', 'mx-art92', 'mx-art93', 'mx-art92ter']);
    expect(ids(normasPermitidas(hechos({ problema: 'distinto_a_lo_ofrecido' }), 'dentro_de_plazo'))).toContain('mx-art7');
    expect(motivoNoPermitida('mx-art82', hechos(), 'dentro_de_plazo')).toBeNull();
  });

  it('fuera_de_alcance no admite ninguna norma, ni las de otro país', () => {
    expect(normasPermitidas(hechos(), 'fuera_de_alcance')).toEqual([]);
    expect(motivoNoPermitida('cl-art20', hechos(), 'dentro_de_plazo')).toMatch(/no pertenece/);
  });

  it('ningún resumen nombra un artículo ajeno, salvo el 93, que nombra al 92', () => {
    for (const n of BASE_MX) {
      const nombrados = [...n.resumen.matchAll(/art[íi]culo\s+(\d+)/gi)].map(m => m[1]);
      expect(nombrados, n.id).toEqual(n.id === 'mx-art93' ? ['92'] : []);
    }
  });
});

describe('plazo()', () => {
  it('caso de demo: recibido el 23-11-2026, límite el 23-01-2027 y quedan 42 días', () => {
    const r = plazo(
      { regla: 'reclamo_art93_mx', fechaRecepcion: '2026-11-23', fechaComprobante: '2026-11-21', peticion: 'cambio' },
      HOY_DEMO,
    );
    expect(r).toEqual({ desde: '2026-11-23', fechaLimite: '2027-01-23', diasRestantes: 42, vencido: false });
  });

  it('el último día del plazo todavía cuenta; el siguiente ya venció', () => {
    const e = { regla: 'reclamo_art93_mx', fechaRecepcion: '2026-11-23', fechaComprobante: '2026-11-21', peticion: 'cambio' } as const;
    expect(plazo(e, '2027-01-23')).toMatchObject({ diasRestantes: 0, vencido: false });
    expect(plazo(e, '2027-01-24')).toMatchObject({ diasRestantes: -1, vencido: true });
  });

  it('recibido un 31 de diciembre: el límite es el último día de febrero', () => {
    const r = plazo({ regla: 'reclamo_art93_mx', fechaRecepcion: '2026-12-31', fechaComprobante: '2026-12-31', peticion: 'cambio' }, '2027-01-10');
    expect(r.fechaLimite).toBe('2027-02-28');
  });

  it('la regla de Chile no está construida', () => {
    expect(() => plazo({ regla: 'garantia_legal_cl', fechaRecepcion: '2026-10-02', fechaComprobante: '2026-10-02', peticion: 'cambio' }, HOY_DEMO)).toThrow();
  });
});

describe('análisis por reglas', () => {
  it('caso de demo: dentro de plazo, arts. 82, 92 y 93, límite 23-01-2027', () => {
    const d = analisisPorReglas(HECHOS, HOY_DEMO);
    expect(AnalisisDerecho.safeParse(d).success).toBe(true);
    expect(d).toMatchObject({
      escenario: 'dentro_de_plazo',
      normaPrincipal: 'mx-art82',
      normasApoyo: ['mx-art92', 'mx-art93'],
      fechaLimite: '2027-01-23',
      diasRestantes: 42,
      peticionRecomendada: 'cambio',
      origen: 'reglas',
    });
  });

  it('con más de dos meses: revisar_garantia, sin fecha límite y sin decir que perdió sus derechos', () => {
    const d = analisisPorReglas(hechos({ fechaCompra: '2026-08-01', fechaRecepcion: '2026-08-03', fechaFalla: '2026-12-01' }), HOY_DEMO);
    expect(AnalisisDerecho.safeParse(d).success).toBe(true);
    expect(d.escenario).toBe('revisar_garantia');
    expect(d.fechaLimite).toBeNull();
    expect(d.diasRestantes).toBeNull();
    expect(d.normaPrincipal).toBe('mx-art82');
    expect(d.normasApoyo).toEqual(['mx-art79']);
    expect(d.explicacionSimple).toMatch(/sin revisar tu garantía/);
    expect(d.explicacionSimple).not.toMatch(/perdiste|perdió|venci|caduc/i);
  });

  it('con más de dos meses y garantía ofrecida, agrega el art. 77', () => {
    const d = analisisPorReglas(hechos({ fechaCompra: '2026-08-01', fechaRecepcion: '2026-08-03', ofrecidoConGarantia: true }), HOY_DEMO);
    expect(d.normasApoyo).toEqual(['mx-art79', 'mx-art77']);
  });

  it('sin petición recomienda cambio; si no se sabe la recepción, lo advierte', () => {
    const d = analisisPorReglas(hechos({ peticion: null, fechaRecepcion: '2026-11-21', fechaRecepcionSupuesta: true }), HOY_DEMO);
    expect(d.peticionRecomendada).toBe('cambio');
    expect(d.fechaLimite).toBe('2027-01-21');
    expect(d.advertencias).toHaveLength(1);
  });

  it('toda norma del análisis está permitida en su escenario', () => {
    for (const h of [HECHOS, hechos({ fechaRecepcion: '2026-08-03', fechaCompra: '2026-08-01', ofrecidoConGarantia: true }), hechos({ problema: 'distinto_a_lo_ofrecido' })]) {
      const d = analisisPorReglas(h, HOY_DEMO);
      for (const id of [d.normaPrincipal!, ...d.normasApoyo]) expect(motivoNoPermitida(id, h, d.escenario)).toBeNull();
    }
  });
});

describe('directorio', () => {
  it('tiene las siete tiendas de México; solo Coppel lleva respaldo, con su fuente y fecha', () => {
    expect(DIRECTORIO).toHaveLength(7);
    const conRespaldo = DIRECTORIO.filter(t => t.respaldo !== null);
    expect(conRespaldo).toHaveLength(1);
    expect(conRespaldo[0]).toMatchObject({
      nombres: ['coppel'],
      dominios: ['coppel.com', 'centrodeayuda.coppel.com'],
      concilianet: true,
      respaldo: {
        correo: 'atencion@coppel.com',
        nombreCanal: 'Atención a clientes Coppel',
        fuenteUrl: 'https://centrodeayuda.coppel.com/s/',
        verificadoEl: '2026-12-10',
      },
    });
    for (const t of DIRECTORIO) {
      expect(t.pais).toBe('MX');
      expect(t.dominios.length).toBeGreaterThan(0);
      for (const d of t.dominios) expect(d).toMatch(/^[a-z0-9.-]+\.[a-z]{2,}$/);
    }
  });

  it('reconoce la tienda por sus variantes, como palabra completa', () => {
    expect(buscarTienda('Coppel', 'MX')?.nombres).toContain('coppel');
    expect(buscarTienda('TIENDAS COPPEL S.A. DE C.V.', 'MX')?.nombres).toContain('coppel');
    expect(buscarTienda('Wal-Mart de México', 'MX')?.dominios).toEqual(['walmart.com.mx']);
    expect(buscarTienda('MercadoLibre', 'MX')?.dominios).toEqual(['mercadolibre.com.mx']);
    expect(buscarTienda('The Home Depot', 'MX')?.dominios).toEqual(['homedepot.com.mx']);
    expect(buscarTienda('BanCoppel', 'MX')).toBeNull();
    expect(buscarTienda('Tienda de la esquina', 'MX')).toBeNull();
    expect(buscarTienda('', 'MX')).toBeNull();
    expect(buscarTienda('Coppel', 'CL')).toBeNull();
  });

  it('datos de Profeco: Concilianet con cinco pasos y el marcador de domicilio', () => {
    expect(PROFECO.concilianet.portalUrl).toBe('https://concilianet.profeco.gob.mx/Concilianet/inicio.jsp');
    expect(PROFECO.concilianet.pasos).toHaveLength(5);
    expect(PROFECO.telefono.pasos.join(' ')).toMatch(/55 5568 8722/);
    expect(PROFECO.marcadorDomicilio).toBe('Mi domicilio: [TU DOMICILIO]');
  });
});
