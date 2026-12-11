import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AnalisisDerecho, AprobarRespuesta, Boleta, CanalReclamo, Carta, Caso, CasoConEventos, ERRORES, CodigoError,
  Escalamiento, EventoCaso, Hechos, NormaId, NormaVista, NuevoCaso, Relato, RespuestaError, RevisionCarta,
  TRANSICIONES, EstadoCaso, cierreCarta, mensajeError, puedeTransicionar, textoCarta,
} from '@/contracts';
import {
  BOLETA, CANAL, CARTA, HECHOS, NORMAS_EJEMPLO, RELATO, REVISION, casoEjemplo, casoEjemploEnviado,
  derechoEjemplo, escalamientoEjemplo, eventosEjemplo,
} from '@/fakes';

describe('cada esquema acepta el caso de ejemplo', () => {
  it.each([
    ['Relato', Relato, RELATO],
    ['Boleta', Boleta, BOLETA],
    ['Hechos', Hechos, HECHOS],
    ['AnalisisDerecho', AnalisisDerecho, derechoEjemplo()],
    ['CanalReclamo', CanalReclamo, CANAL],
    ['Carta', Carta, CARTA],
    ['RevisionCarta', RevisionCarta, REVISION],
    ['Escalamiento', Escalamiento, escalamientoEjemplo()],
    ['Caso (listo_para_aprobar)', Caso, casoEjemplo()],
    ['Caso (enviado)', Caso, casoEjemploEnviado()],
  ] as const)('%s', (_nombre, esquema, valor) => {
    expect(esquema.safeParse(valor).error?.issues).toBeUndefined();
  });

  it('NormaVista', () => {
    for (const n of NORMAS_EJEMPLO) expect(NormaVista.safeParse(n).success).toBe(true);
  });

  it('la secuencia de eventos de ejemplo', () => {
    const eventos = eventosEjemplo().map((e, i) => ({ ...e, seq: i + 1, ts: '2026-12-12T15:00:00.000Z', runId: 'run_1' }));
    for (const e of eventos) expect(EventoCaso.safeParse(e).error?.issues).toBeUndefined();
    expect(eventos).toHaveLength(24);
    expect(eventos[0]).toMatchObject({ tipo: 'caso.estado', estado: 'procesando' });
    expect(eventos.at(-1)?.tipo).toBe('caso.listo');
  });

  it('las respuestas de la API', () => {
    expect(CasoConEventos.safeParse({ caso: casoEjemplo(), eventos: [], ahora: '2026-12-12T15:00:00.000Z' }).success).toBe(true);
    expect(AprobarRespuesta.safeParse({
      caso: casoEjemploEnviado(), pasos: [{ paso: 'pdf', ok: true, texto: 'PDF generado' }],
    }).success).toBe(true);
    expect(RespuestaError.safeParse({ error: { codigo: 'CASO_NO_EXISTE', mensaje: 'x' } }).success).toBe(true);
  });

  it('NuevoCaso exige relato o audio', () => {
    const base = {
      persona: { nombre: 'Mariana Torres', correo: 'mariana@example.com' },
      pais: 'MX',
      boleta: { mime: 'image/png', bytes: new Uint8Array([1]) },
    };
    expect(NuevoCaso.safeParse({ ...base, relatoEscrito: 'x'.repeat(20), audio: null }).success).toBe(true);
    expect(NuevoCaso.safeParse({ ...base, relatoEscrito: null, audio: null }).success).toBe(false);
  });

  it('demo/mx/caso-esperado.json es un Caso válido e igual al ejemplo', () => {
    const json = JSON.parse(readFileSync('demo/mx/caso-esperado.json', 'utf8'));
    expect(Caso.parse(json)).toEqual(casoEjemplo());
  });

  it('el caso de demo da el resultado del guion', () => {
    const d = derechoEjemplo('2026-12-12');
    expect(d).toMatchObject({ escenario: 'dentro_de_plazo', fechaLimite: '2027-01-23', diasRestantes: 42 });
    expect(NormaId.options).toHaveLength(23);
  });
});

describe('invariantes', () => {
  it('un CanalReclamo de tipo correo sin correo falla', () => {
    expect(CanalReclamo.safeParse({ ...CANAL, correo: null }).success).toBe(false);
  });

  it('formulario exige urlFormulario; no_encontrado no lleva nada', () => {
    expect(CanalReclamo.safeParse({ ...CANAL, tipo: 'formulario', correo: null }).success).toBe(false);
    const vacio = { ...CANAL, tipo: 'no_encontrado', correo: null, fuenteUrl: null, verificado: false, origen: 'ninguno' };
    expect(CanalReclamo.safeParse(vacio).success).toBe(true);
    expect(CanalReclamo.safeParse({ ...vacio, verificado: true }).success).toBe(false);
    expect(CanalReclamo.safeParse({ ...vacio, origen: 'directorio' }).success).toBe(false);
    expect(CanalReclamo.safeParse({ ...vacio, correo: 'a@b.mx' }).success).toBe(false);
  });

  it('AnalisisDerecho: plazo y normas según el escenario', () => {
    const d = derechoEjemplo();
    expect(AnalisisDerecho.safeParse({ ...d, normaPrincipal: null }).success).toBe(false);
    expect(AnalisisDerecho.safeParse({ ...d, fechaLimite: null }).success).toBe(false);
    expect(AnalisisDerecho.safeParse({ ...d, escenario: 'revisar_garantia' }).success).toBe(false);
    expect(AnalisisDerecho.safeParse({ ...d, escenario: 'revisar_garantia', fechaLimite: null, diasRestantes: null }).success).toBe(true);
    expect(AnalisisDerecho.safeParse({ ...d, escenario: 'fuera_de_alcance', fechaLimite: null }).success).toBe(false);
    expect(AnalisisDerecho.safeParse({
      ...d, escenario: 'fuera_de_alcance', fechaLimite: null, normaPrincipal: null, normasApoyo: [],
    }).success).toBe(true);
  });

  it('una norma de otro país falla', () => {
    expect(Caso.safeParse(casoEjemplo({ derecho: { ...derechoEjemplo(), normasApoyo: ['cl-art20'] } })).success).toBe(false);
    expect(Caso.safeParse(casoEjemplo({ carta: { ...CARTA, normasCitadas: ['cl-art21'] } })).success).toBe(false);
    expect(Caso.safeParse(casoEjemplo({ normas: [{ ...NORMAS_EJEMPLO[0]!, id: 'cl-art12' }] })).success).toBe(false);
  });

  it('la carta solo cita normas del análisis', () => {
    expect(Caso.safeParse(casoEjemplo({ carta: { ...CARTA, normasCitadas: ['mx-art92ter'] } })).success).toBe(false);
  });

  it('listo_para_aprobar exige hechos, derecho, canal, carta y escalamiento', () => {
    for (const campo of ['hechos', 'derecho', 'canal', 'carta', 'escalamiento'] as const) {
      expect(Caso.safeParse(casoEjemplo({ [campo]: null })).success, campo).toBe(false);
    }
  });

  it('un caso enviado exige envío hecho y seguimiento', () => {
    expect(Caso.safeParse(casoEjemplo({ estado: 'enviado' })).success).toBe(false);
    const enviado = casoEjemploEnviado();
    expect(Caso.safeParse({ ...enviado, seguimiento: null }).success).toBe(false);
    expect(Caso.safeParse({
      ...enviado, envio: { ...enviado.envio!, correo: { ...enviado.envio!.correo, estado: 'pendiente' } },
    }).success).toBe(false);
  });

  it('la moneda corresponde al país', () => {
    expect(Caso.safeParse(casoEjemplo({ hechos: { ...HECHOS, moneda: 'CLP' } })).success).toBe(false);
  });
});

describe('tabla de transiciones', () => {
  const permitidas: [EstadoCaso, EstadoCaso][] = [
    ['recibido', 'procesando'], ['error', 'procesando'],
    ['procesando', 'listo_para_aprobar'], ['procesando', 'error'],
    ['procesando', 'plazos_guardados'], ['plazos_guardados', 'procesando'],
    ['listo_para_aprobar', 'enviado'], ['enviado', 'toca_seguimiento'],
    ['enviado', 'resuelto'], ['enviado', 'escalado'],
    ['toca_seguimiento', 'resuelto'], ['toca_seguimiento', 'escalado'],
  ];

  it('permite exactamente las de la spec', () => {
    const clave = ([de, a]: [EstadoCaso, EstadoCaso]) => `${de}>${a}`;
    const esperadas = new Set(permitidas.map(clave));
    for (const de of EstadoCaso.options) {
      for (const a of EstadoCaso.options) {
        expect(puedeTransicionar(de, a), `${de} → ${a}`).toBe(esperadas.has(clave([de, a])));
      }
    }
    expect(Object.keys(TRANSICIONES).sort()).toEqual([...EstadoCaso.options].sort());
  });
});

describe('textoCarta', () => {
  it('compone los bloques en orden, con el cierre fijo', () => {
    const texto = textoCarta(CARTA);
    expect(texto.split('\n\n')).toEqual([
      CARTA.bloqueCompra, CARTA.parrafoFalla, CARTA.bloqueLey, CARTA.parrafoPeticion,
      'Agradeceré su respuesta por escrito dentro de 5 días hábiles.',
    ]);
    expect(cierreCarta(5)).toBe('Agradeceré su respuesta por escrito dentro de 5 días hábiles.');
  });

  it('sin bloque de ley, lo omite', () => {
    const texto = textoCarta({ ...CARTA, bloqueLey: null, normasCitadas: [] });
    expect(texto.split('\n\n')).toHaveLength(4);
    expect(texto).not.toContain('artículo');
  });

  it('la carta de ejemplo trae los datos del ticket y cabe en 250 palabras', () => {
    const texto = textoCarta(CARTA);
    for (const dato of ['Coppel', '$8,999.00', '21 de noviembre de 2026', '0045127', 'artículo 82', 'artículo 93']) {
      expect(texto).toContain(dato);
    }
    expect(texto.split(/\s+/).length).toBeLessThanOrEqual(250);
  });
});

describe('errores', () => {
  it('cada código tiene texto, y HTTP según la spec', () => {
    expect(Object.keys(ERRORES).sort()).toEqual([...CodigoError.options].sort());
    expect(ERRORES.DATOS_INVALIDOS.http).toBe(400);
    expect(ERRORES.ARCHIVO_GRANDE.http).toBe(413);
    expect(ERRORES.SIN_REINTENTOS.http).toBe(409);
    expect(ERRORES.CARTA_NO_VALIDA.http).toBe(422);
    expect(ERRORES.CORREO_FALLO.http).toBe(502);
    expect(ERRORES.TIEMPO_AGOTADO.http).toBeNull();
  });

  it('en Chile, «ticket» se reemplaza por «boleta»', () => {
    expect(mensajeError('BOLETA_ILEGIBLE', 'CL')).toBe('No pudimos leer la boleta. Sácale otra foto, con luz y de frente.');
    expect(mensajeError('FALTA_FECHA', 'CL')).toBe('No encontramos la fecha de compra. Sácale otra foto a la boleta.');
    expect(mensajeError('BOLETA_ILEGIBLE')).toContain('ticket');
  });
});
