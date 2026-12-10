// Datos de escalamiento ante Profeco. Fuente: docs/spec/04-base-legal.md §2 («Si la empresa no responde»).
// Verificados el 10-12-2026. Todo texto es fijo: aquí no escribe ningún modelo.

export const PROFECO = {
  organismo: 'PROFECO',
  concilianet: {
    via: 'concilianet',
    portalNombre: 'Concilianet',
    portalUrl: 'https://concilianet.profeco.gob.mx/Concilianet/inicio.jsp',
    pasos: [
      'Entra a Concilianet y crea tu cuenta.',
      'Elige la empresa.',
      'Pega el texto que te dejamos listo y completa tu domicilio.',
      'Adjunta tu identificación, el ticket y la carta en PDF.',
      'Envía. Profeco te cita a una audiencia en línea.',
    ],
  },
  telefono: {
    via: 'telefono_consumidor',
    portalNombre: 'Teléfono del Consumidor',
    portalUrl: 'https://www.gob.mx/profeco/documentos/tuviste-algun-problema-de-consumo',
    // El primer paso se arma con el nombre de la tienda: «no la encontramos en la lista».
    pasos: [
      'Llama al Teléfono del Consumidor: 55 5568 8722 o 800 468 8722. Es gratis.',
      'Si prefieres escribir, el correo es asesoria@profeco.gob.mx. También puedes ir a la oficina de Profeco más cercana.',
      'Cuenta tu caso con el texto que te dejamos listo y completa tu domicilio.',
      'Ten a la mano tu identificación, el ticket y la carta en PDF.',
    ],
  },
  documentos: [
    'Identificación oficial',
    'Ticket de compra',
    'Carta de reclamo en PDF (reclamo.pdf)',
    'Póliza de garantía, si la tienes',
  ],
  /** El MVP no pide ni guarda el domicilio: la persona lo completa (art. 99 LFPC). */
  marcadorDomicilio: 'Mi domicilio: [TU DOMICILIO]',
} as const;
