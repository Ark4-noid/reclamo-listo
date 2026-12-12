import { describe, expect, it } from 'vitest';
import {
  bajadaDecision, bajadaFecha, diaDelAviso, esCodigoDeFecha, fechaEnRango, fechaLeida, limitesDeFecha, lineaDeTiempo,
  loQueFaltaParaRegistrar, notaAvisoSinCancelar, notaDelAviso, origenDeLaFecha, pasoDeLaBarra, rotuloAdelanto, tituloDecision,
} from '@/components/suscripcion/textosSuscripcion';
import { suscripcionEjemplo, suscripcionEjemploAdelantada, suscripcionEjemploError } from '@/fakes';

const datos = (fechaCobro: string, monto: number | null = 149) => ({ servicio: 'Cine Demo', monto, fechaCobro });

describe('título de la decisión', () => {
  it('hoy, mañana, «El {fecha}» y ya pasó, con monto', () => {
    expect(tituloDecision(datos('2026-12-19'), '2026-12-19')).toBe('Hoy Cine Demo te cobra $149.00.');
    expect(tituloDecision(datos('2026-12-19'), '2026-12-18')).toBe('Mañana Cine Demo te cobra $149.00.');
    expect(tituloDecision(datos('2026-12-19'), '2026-12-12')).toBe('El 19 de diciembre Cine Demo te cobra $149.00.');
    expect(tituloDecision(datos('2026-12-19'), '2026-12-20')).toBe('Cine Demo iba a cobrarte $149.00 el 19 de diciembre.');
  });

  it('sin monto, se omite', () => {
    expect(tituloDecision(datos('2026-12-19', null), '2026-12-19')).toBe('Hoy Cine Demo te cobra.');
    expect(tituloDecision(datos('2026-12-19', null), '2026-12-18')).toBe('Mañana Cine Demo te cobra.');
    expect(tituloDecision(datos('2026-12-19', null), '2026-12-12')).toBe('El 19 de diciembre Cine Demo te cobra.');
    expect(tituloDecision(datos('2026-12-19', null), '2026-12-20')).toBe('Cine Demo iba a cobrarte el 19 de diciembre.');
  });

  it('cruza fin de mes y de año contando días de calendario', () => {
    expect(tituloDecision(datos('2027-01-01'), '2026-12-31')).toBe('Mañana Cine Demo te cobra $149.00.');
    expect(tituloDecision(datos('2027-01-02'), '2026-12-31')).toBe('El 2 de enero Cine Demo te cobra $149.00.');
  });

  it('la bajada cambia solo si el cobro ya pasó', () => {
    expect(bajadaDecision(datos('2026-12-19'), '2026-12-19')).toBe('¿Qué hacemos con tu suscripción?');
    expect(bajadaDecision(datos('2026-12-19'), '2026-12-20')).toBe('Todavía puedes pedir la cancelación para que no te cobren otra vez.');
  });
});

describe('rótulo «Tiempo adelantado para demo»', () => {
  it('aparece solo con aviso.adelantado', () => {
    expect(rotuloAdelanto(suscripcionEjemplo().aviso)).toBeNull();
    expect(rotuloAdelanto(null)).toBeNull();
    expect(rotuloAdelanto(suscripcionEjemploAdelantada().aviso)).toEqual({
      texto: 'Tiempo adelantado para demo: 60 segundos.',
      enLaVidaReal: 'En la vida real: el 18 de diciembre, un día antes del cobro.',
    });
  });

  it('con un segundo no dice «1 segundos»', () => {
    const aviso = { ...suscripcionEjemploAdelantada().aviso!, segundosAdelanto: 1 };
    expect(rotuloAdelanto(aviso)?.texto).toBe('Tiempo adelantado para demo: 1 segundo.');
  });
});

describe('el aviso', () => {
  it('el día sale de aviso.instante, en fecha de México', () => {
    expect(diaDelAviso(suscripcionEjemplo().aviso!)).toBe('18 de diciembre');
    // 03:00 UTC del 19 todavía es 18 en México.
    expect(diaDelAviso({ instante: '2026-12-19T03:00:00.000Z' })).toBe('18 de diciembre');
  });

  it('la nota dice si hay correo, si no está permitido o si falló', () => {
    const aviso = suscripcionEjemplo().aviso!;
    expect(notaDelAviso(aviso)).toBe('El aviso se envía al buzón de prueba.');
    expect(notaDelAviso({ ...aviso, correo: null })).toBe('En la demostración no enviamos el aviso a este correo. Guarda el enlace y vuelve ese día.');
    expect(notaDelAviso({ ...aviso, correo: { estado: 'fallo', clave: 'k', idProveedor: null, en: null } }))
      .toBe('No pudimos programar el correo. Guarda el enlace y vuelve ese día.');
  });

  it('tras decidir, avisa solo si el recordatorio programado quedó sin cancelar', () => {
    const aviso = suscripcionEjemplo().aviso!;
    expect(notaAvisoSinCancelar(aviso)).toBeNull();
    expect(notaAvisoSinCancelar(null)).toBeNull();
    expect(notaAvisoSinCancelar({ ...aviso, sinCancelar: true })).toBe('Puede que igual te llegue el recordatorio programado; ignóralo.');
  });

  it('la línea de tiempo: hoy, el día del aviso y el día del cobro', () => {
    expect(lineaDeTiempo(suscripcionEjemplo())).toEqual([
      { estado: 'hecho', cuando: 'Hoy', texto: 'Registrada' },
      { estado: 'pendiente', cuando: '18 de diciembre', texto: 'Te avisamos por correo. Decides desde el correo: Cancelar o Mantener.' },
      { estado: 'eventual', cuando: '19 de diciembre', texto: 'Cine Demo cobra $149.00' },
    ]);
  });

  it('sin correo de aviso programado no promete decidir desde el correo', () => {
    const base = suscripcionEjemplo();
    const sinCorreo = lineaDeTiempo({ ...base, aviso: { ...base.aviso!, correo: null } });
    expect(sinCorreo[1]?.texto).toBe('Te avisamos, con la cancelación lista');
    const conFallo = lineaDeTiempo({ ...base, aviso: { ...base.aviso!, correo: { estado: 'fallo', clave: 'k', idProveedor: null, en: null } } });
    expect(conFallo[1]?.texto).toBe('Te avisamos, con la cancelación lista');
  });
});

describe('lo que entendimos', () => {
  it('dice el origen de la fecha solo si la escribió la persona o se calculó', () => {
    const base = { fechaInicio: '2026-12-12', diasPrueba: 7 };
    expect(origenDeLaFecha({ ...base, fechaCobroOrigen: 'persona' })).toBe('Fecha que tú indicaste');
    expect(origenDeLaFecha({ ...base, fechaCobroOrigen: 'calculada' })).toBe('Calculada: 12 de diciembre + 7 días de prueba');
    expect(origenDeLaFecha({ ...base, fechaCobroOrigen: 'captura' })).toBeNull();
  });
});

describe('fecha del cobro', () => {
  it('reconoce los tres códigos que piden la fecha', () => {
    expect(esCodigoDeFecha('FALTA_FECHA_COBRO')).toBe(true);
    expect(esCodigoDeFecha('COBRO_YA_PASO')).toBe(true);
    expect(esCodigoDeFecha('COBRO_MUY_LEJOS')).toBe(true);
    expect(esCodigoDeFecha('CAPTURA_ILEGIBLE')).toBe(false);
  });

  it('los límites salen de la hora del servidor en fecha de México', () => {
    // 00:30 UTC del 13 todavía es 12 en México.
    expect(limitesDeFecha('2026-12-13T00:30:00.000Z')).toEqual({ minimo: '2026-12-12', maximo: '2027-01-11' });
    const limites = limitesDeFecha('2026-12-12T18:00:00.000Z');
    expect(fechaEnRango('2026-12-12', limites)).toBe(true);
    expect(fechaEnRango('2027-01-11', limites)).toBe(true);
    expect(fechaEnRango('2026-12-11', limites)).toBe(false);
    expect(fechaEnRango('2027-01-12', limites)).toBe(false);
    expect(fechaEnRango('', limites)).toBe(false);
  });

  it('la bajada cita la fecha que no sirvió', () => {
    expect(bajadaFecha('FALTA_FECHA_COBRO', null)).toBe('No encontramos la fecha del cobro en tu captura.');
    expect(bajadaFecha('COBRO_YA_PASO', '2026-12-01')).toBe('Leímos 1 de diciembre. Si está mal, corrígela.');
    expect(bajadaFecha('COBRO_MUY_LEJOS', '2027-03-01'))
      .toBe('Leímos 1 de marzo. Por ahora solo avisamos cobros de los próximos 30 días. Si está mal, corrígela.');
    expect(bajadaFecha('COBRO_YA_PASO', null)).toBe('Si está mal, corrígela.');
  });

  it('la fecha leída: la escrita por la persona manda; si no, la de la captura o la calculada', () => {
    const error = suscripcionEjemploError('COBRO_YA_PASO');
    expect(fechaLeida(error)).toBeNull();
    expect(fechaLeida({ ...error, fechaCobroManual: '2026-12-01' })).toBe('2026-12-01');
    expect(fechaLeida({ ...error, lectura: { ...error.lectura!, fechaCobro: '2026-11-30' } })).toBe('2026-11-30');
    expect(fechaLeida({ ...error, lectura: { ...error.lectura!, fechaInicio: '2026-11-28', diasPrueba: 7 } })).toBe('2026-12-05');
  });
});

describe('barra de pasos y registro', () => {
  it('cada estado cae en su paso', () => {
    expect(pasoDeLaBarra('recibido', false)).toEqual({ actual: 1, completo: false });
    expect(pasoDeLaBarra('procesando', false)).toEqual({ actual: 1, completo: false });
    expect(pasoDeLaBarra('error', false)).toEqual({ actual: 1, completo: false });
    expect(pasoDeLaBarra('vigilando', false)).toEqual({ actual: 2, completo: false });
    expect(pasoDeLaBarra('vigilando', true)).toEqual({ actual: 3, completo: false });
    expect(pasoDeLaBarra('toca_decidir', false)).toEqual({ actual: 3, completo: false });
    expect(pasoDeLaBarra('solicitud_enviada', false)).toEqual({ actual: 3, completo: true });
    expect(pasoDeLaBarra('mantenida', false)).toEqual({ actual: 3, completo: true });
  });

  it('dice qué falta para registrar, en el orden de la pantalla', () => {
    expect(loQueFaltaParaRegistrar({ tieneCaptura: false, nombre: '', correo: '' })).toEqual(['la captura del correo', 'tu nombre', 'tu correo']);
    expect(loQueFaltaParaRegistrar({ tieneCaptura: true, nombre: 'Mariana', correo: 'mariana@' })).toEqual(['un correo válido']);
    expect(loQueFaltaParaRegistrar({ tieneCaptura: true, nombre: 'Mariana', correo: 'mariana@example.com' })).toEqual([]);
  });
});
