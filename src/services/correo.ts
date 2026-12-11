// Correo con Resend (docs/spec/02-arquitectura.md, secciones 7 y 9).
// `enviar` es el ÚNICO punto por donde sale correo, y aquí se aplica la regla del modo demostración:
// ningún correo sale hacia direcciones fuera de DEMO_INBOX ∪ ALLOWED_RECIPIENTS.
import { Resend } from 'resend';
import { ErrorReclamo, type MensajeCorreo, type ServicioCorreo } from '@/contracts';

type ResultadoResend = { data: { id: string } | null; error: { name: string; message: string; statusCode?: number | null } | null };

/** Lo que se usa del SDK de Resend. Las pruebas entregan uno simulado. */
export interface ClienteResend {
  emails: {
    send(
      mensaje: {
        from: string;
        to: string;
        cc?: string;
        replyTo?: string;
        subject: string;
        text: string;
        html?: string;
        attachments?: { filename: string; content: Buffer; contentType: string }[];
        scheduledAt?: string;
      },
      opciones: { idempotencyKey: string },
    ): Promise<ResultadoResend>;
    cancel(id: string): Promise<{ data: unknown; error: ResultadoResend['error'] }>;
  };
}

export type OpcionesCorreoResend = {
  /** EMAIL_MODE. Solo existe 'demo': con cualquier otro valor el servicio no se crea. */
  modo: string;
  /** EMAIL_FROM */
  remitente: string;
  /** DEMO_INBOX: el buzón que simula a la tienda. Siempre permitido. */
  buzonDemo: string;
  /** ALLOWED_RECIPIENTS: personas que reciben copia y aviso. Una lista vacía sigue vacía. */
  permitidos: string[];
  cliente: ClienteResend;
};

const normalizar = (correo: string) => correo.trim().toLowerCase();

/** Lista de destinos permitidos en modo demostración. */
export function destinosPermitidos(buzonDemo: string, permitidos: string[]): (correo: string) => boolean {
  const lista = new Set([buzonDemo, ...permitidos].map(normalizar).filter(Boolean));
  return correo => lista.has(normalizar(correo));
}

/** Error del proveedor, sin direcciones ni contenido del mensaje. */
export class ErrorResend extends Error {
  readonly tipo: string;
  readonly estado: number | null;

  constructor(operacion: string, error: NonNullable<ResultadoResend['error']>) {
    super(`Resend rechazó ${operacion}: ${error.name}${error.statusCode ? ` (${error.statusCode})` : ''}`);
    this.name = 'ErrorResend';
    this.tipo = error.name;
    this.estado = error.statusCode ?? null;
  }
}

/**
 * Resend rechazó la cancelación de forma definitiva (el correo ya salió, ya estaba cancelado, no existe o la
 * clave no tiene permiso): repetirla no cambia nada. Cualquier otra falla (red, límite de peticiones, error
 * del proveedor) es transitoria.
 */
export function cancelacionRechazada(e: unknown): boolean {
  return e instanceof ErrorResend && e.estado !== null && e.estado >= 400 && e.estado < 500 && e.estado !== 408 && e.estado !== 429;
}

export function crearCorreoResend(o: OpcionesCorreoResend): ServicioCorreo {
  if (o.modo !== 'demo') throw new Error('EMAIL_MODE debe ser "demo": no hay otro modo de envío');
  const permitido = destinosPermitidos(o.buzonDemo, o.permitidos);

  return {
    async enviar(msg: MensajeCorreo) {
      // Primero la regla del modo demostración: si no pasa, no se llama al proveedor.
      for (const destino of [msg.para, msg.cc]) {
        if (destino !== undefined && !permitido(destino)) throw new ErrorReclamo('DESTINO_NO_PERMITIDO');
      }
      if (!msg.claveIdempotencia) throw new Error('Falta la clave de idempotencia del correo');

      const { data, error } = await o.cliente.emails.send({
        from: o.remitente,
        to: normalizar(msg.para),
        ...(msg.cc !== undefined ? { cc: normalizar(msg.cc) } : {}),
        ...(msg.responderA !== undefined ? { replyTo: msg.responderA } : {}),
        subject: msg.asunto,
        text: msg.texto,
        ...(msg.html !== undefined ? { html: msg.html } : {}),
        ...(msg.adjuntos && msg.adjuntos.length > 0
          ? { attachments: msg.adjuntos.map(a => ({ filename: a.nombre, content: Buffer.from(a.bytes), contentType: a.mime })) }
          : {}),
        ...(msg.programarPara ? { scheduledAt: msg.programarPara.toISOString() } : {}),
      }, { idempotencyKey: msg.claveIdempotencia });

      if (error || !data) throw new ErrorResend('el envío', error ?? { name: 'sin_respuesta', message: '' });
      return { id: data.id };
    },

    async cancelar(id) {
      const { error } = await o.cliente.emails.cancel(id);
      if (error) throw new ErrorResend('la cancelación', error);
    },
  };
}

export function crearClienteResend(apiKey: string): ClienteResend {
  return new Resend(apiKey);
}
