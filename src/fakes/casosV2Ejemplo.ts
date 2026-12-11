// Datos ficticios para desarrollar las pantallas; no implementan cálculos legales ni servicios reales.
import { Caso, type Plazo, type TipoCaso } from '@/contracts';
import { casoEjemplo } from './casoEjemplo';

export const PLAZOS_EJEMPLO: Plazo[] = [{
  id: 'retracto', titulo: 'Arrepentirte de la compra',
  vence: '2026-12-17', desde: '2026-12-10', baseUsada: 'entrega',
  certeza: 'confirmada', base: 'entrega',
  estado: 'vigente', diasRestantes: 5, norma: 'mx-art56',
  supuestos: ['Si compraste a distancia', 'No contamos feriados'], avisoEl: '2026-12-15T15:00:00.000Z',
  diasHabilesSinFeriados: true, accionDisponible: true, textoFecha: 'Hasta el 17 de diciembre de 2026', pregunta: null,
  cita: 'Artículo 56 de la Ley Federal de Protección al Consumidor', fuenteUrl: 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf',
}];

export function casoV2Ejemplo(tipo: TipoCaso = 'defecto', cambios: Partial<Caso> = {}): Caso {
  const anterior = casoEjemplo();
  const base = {
    ...anterior, tipo, id: `caso_demo_${tipo}_000000000001`, persona: null,
    relatoEscrito: 'Compré una pantalla en Tienda Centro y dejó de encender.', relato: null,
    boleta: { ...anterior.boleta!, tienda: 'Tienda Centro', folio: 'DEMO-214', canalCompra: 'a_distancia' as const },
    hechos: { ...anterior.hechos!, tienda: 'Tienda Centro', folio: 'DEMO-214' },
    canal: {
      ...anterior.canal!, correo: 'atencion@tienda-centro.test', nombreCanal: 'Atención de Tienda Centro',
      fuenteUrl: 'https://tienda-centro.test/ayuda', fuenteTitulo: 'Ayuda de Tienda Centro',
    },
    carta: {
      ...anterior.carta!, destinatario: 'Atención de Tienda Centro',
      bloqueCompra: 'Compré una pantalla en Tienda Centro por $8,999.00 MXN.',
    },
    escalamiento: {
      ...anterior.escalamiento!,
      texto: 'Solicito la revisión de mi compra en Tienda Centro. [Tu nombre]',
    },
  } satisfies Caso;
  if (tipo === 'plazos') {
    return Caso.parse({ ...base, estado: 'plazos_guardados', relatoEscrito: null, plazos: PLAZOS_EJEMPLO,
      carta: null, canal: null, revision: null, escalamiento: null, ...cambios });
  }
  if (tipo === 'retracto') {
    return Caso.parse({ ...base, plazos: PLAZOS_EJEMPLO,
      derecho: { ...base.derecho!, escenario: 'retracto', normaPrincipal: 'mx-art56', normasApoyo: [],
        fechaLimite: '2026-12-17', diasRestantes: 5, opciones: ['devolucion_dinero'], peticionRecomendada: 'devolucion_dinero' },
      normas: [{ id: 'mx-art56', cita: 'Artículo 56 de la Ley Federal de Protección al Consumidor',
        resumen: 'Revocación en ventas a distancia', fuenteUrl: 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf' }],
      carta: { ...base.carta, origen: 'plantilla', normasCitadas: ['mx-art56'],
        bloqueLey: 'Con fundamento en el artículo 56 de la Ley Federal de Protección al Consumidor.',
        parrafoFalla: 'Deseo revocar mi consentimiento respecto de esta compra a distancia.',
        parrafoPeticion: 'Solicito el reintegro del precio pagado.' }, ...cambios });
  }
  if (tipo === 'vuelo') {
    const normas = ['mx-lac47bis-vi', 'mx-lac47bis-pago'] as const;
    return Caso.parse({ ...base,
      hechos: { ...base.hechos, tienda: 'Aero Demo', producto: 'Vuelo AD 214', precio: 1749,
        fechaCompra: '2026-12-01', fechaRecepcion: '2026-12-05', problema: 'otro',
        problemaDetalle: 'Vuelo cancelado por falla técnica.', peticion: 'devolucion_dinero' },
      boleta: null, relatoEscrito: 'Aero Demo canceló mi vuelo AD 214 por falla técnica. Quiero mi dinero de vuelta.',
      vuelo: { aerolinea: 'Aero Demo', numero: 'AD 214', fecha: '2026-12-05',
        origen: 'Ciudad de México', destino: 'Guadalajara', precioBoleto: 1749, precioOrigen: 'documento',
        situacion: { tipo: 'cancelacion', minutosRetraso: null, causa: 'tecnica', eleccion: 'reembolso',
          precioBoleto: 1749, parteNoRealizada: null },
        compensacion: { tramo: 'cancelacion', normas,
          conceptos: [
            { tipo: 'indemnizacion_minima', porcentaje: 25, monto: 437.25, texto: 'Podrías tener derecho a al menos $437.25 si la causa es de la aerolínea.' },
            { tipo: 'reintegro', porcentaje: null, monto: 1749, texto: 'Reintegro del boleto' },
          ], formula: '25 % × $1,749.00 = $437.25', avisos: ['Aplica si la causa es de la aerolínea.'] } },
      derecho: { ...base.derecho!, normaPrincipal: normas[0], normasApoyo: [normas[1]],
        opciones: ['devolucion_dinero'], peticionRecomendada: 'devolucion_dinero' },
      normas: normas.map(id => ({ id, cita: 'Artículo 47 Bis de la Ley de Aviación Civil',
        resumen: 'Cancelación atribuible a la aerolínea y plazo de pago', fuenteUrl: 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LAC.pdf' })),
      canal: { ...base.canal, correo: 'reclamos@aero-demo.test', nombreCanal: 'Reclamos de Aero Demo',
        fuenteUrl: 'https://aero-demo.test/ayuda', fuenteTitulo: 'Ayuda de Aero Demo' },
      carta: { ...base.carta, asunto: 'Reclamo por cancelación del vuelo AD 214', destinatario: 'Aero Demo',
        bloqueCompra: 'Boleto del vuelo AD 214 por $1,749.00 MXN, del 5 de diciembre de 2026.',
        bloqueLey: 'Artículo 47 Bis, fracción VI, Ley de Aviación Civil: indemnización no inferior al 25 %.',
        parrafoFalla: 'El vuelo fue cancelado por falla técnica, según lo informado.',
        parrafoPeticion: 'Solicito el reintegro de $1,749.00 y una indemnización no inferior a $437.25, si la causa es atribuible a la aerolínea.',
        normasCitadas: normas },
      escalamiento: { ...base.escalamiento, texto: 'Dejamos preparada la queja por el vuelo AD 214 de Aero Demo para que la presentes tú.' }, ...cambios });
  }
  if (tipo === 'cobro') {
    return Caso.parse({ ...base, boleta: null,
      relatoEscrito: 'Tienda Centro me cobró dos veces la misma compra.',
      hechos: { ...base.hechos, producto: 'Cobro duplicado', precio: 1299, problema: 'otro',
        problemaDetalle: 'Dos cargos del mismo importe el mismo día.', peticion: 'devolucion_dinero' },
      cobro: { movimientos: [1, 2].map(n => ({ n, fecha: '2026-12-02', comercio: 'Tienda Centro',
        comercioNormalizado: 'TIENDA CENTRO', monto: 1299, moneda: 'MXN' })),
        anomalias: [{ tipo: 'duplicado', movimientos: [1, 2], texto: 'Dos cobros de $1,299.00 de Tienda Centro el 2 de diciembre.', confianza: 'alta' }],
        senalados: [2], via: 'comercio', viaOrigen: 'relato', montoReclamado: 1299, limite: '2027-03-02' },
      derecho: { ...base.derecho!, normaPrincipal: 'mx-art7', normasApoyo: [],
        opciones: ['devolucion_dinero'], peticionRecomendada: 'devolucion_dinero' },
      normas: [{ id: 'mx-art7', cita: 'Artículo 7 de la Ley Federal de Protección al Consumidor',
        resumen: 'Respetar precios y condiciones ofrecidos', fuenteUrl: 'https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf' }],
      carta: { ...base.carta, asunto: 'Reclamo por cobro duplicado',
        bloqueCompra: 'Dos cargos de $1,299.00 MXN en Tienda Centro el 2 de diciembre de 2026.',
        bloqueLey: 'Artículo 7 de la Ley Federal de Protección al Consumidor.',
        parrafoFalla: 'La misma compra aparece cobrada dos veces.', parrafoPeticion: 'Solicito la devolución de un cargo por $1,299.00 MXN.',
        normasCitadas: ['mx-art7'] }, ...cambios });
  }
  return Caso.parse({ ...base, ...cambios });
}
