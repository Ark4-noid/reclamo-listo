// Servicios falsos: correo en consola, transcripción fija, límites abiertos y un PDF simple pero real.
import { PDFDocument, StandardFonts, type PDFFont } from 'pdf-lib';
import {
  ErrorReclamo, avisoLegalDe,
  type Caso, type MensajeCorreo, type ServicioCorreo, type ServicioLimites, type ServicioPdf, type ServicioTranscripcion,
} from '@/contracts';
import { obtenerModuloTipo } from '@/services/tipos';
import { fechaLarga } from '@/lib/fechas';
import { RELATO_EJEMPLO } from './casoEjemplo';

// --- Correo -----------------------------------------------------------------

export type CorreoRegistrado = MensajeCorreo & { id: string; cancelado: boolean };

export type CorreoFalso = ServicioCorreo & {
  /** Lo que «salió», para las pruebas. Una entrada por clave de idempotencia. */
  enviados: CorreoRegistrado[];
  /** Cada llamada aceptada a `enviar`, incluidos los reintentos con una clave repetida. */
  intentos: MensajeCorreo[];
};

export type OpcionesCorreoConsola = {
  /** Buzón que simula a la tienda (DEMO_INBOX). Siempre permitido. */
  buzonDemo: string;
  /** Personas que reciben copia y aviso (ALLOWED_RECIPIENTS). Una lista vacía sigue vacía. */
  permitidos: string[];
  silencioso?: boolean;
};

/**
 * Correo falso. Aplica la misma regla que el real: solo sale correo hacia
 * `buzonDemo` ∪ `permitidos`; cualquier otro `para` o `cc` lanza DESTINO_NO_PERMITIDO.
 */
export function crearCorreoConsola(opciones: OpcionesCorreoConsola): CorreoFalso {
  const enviados: CorreoRegistrado[] = [];
  const intentos: MensajeCorreo[] = [];
  const porClave = new Map<string, CorreoRegistrado>();
  const lista = new Set([opciones.buzonDemo, ...opciones.permitidos].map(c => c.trim().toLowerCase()));

  return {
    enviados,
    intentos,
    async enviar(msg) {
      for (const destino of [msg.para, msg.cc]) {
        if (destino !== undefined && !lista.has(destino.trim().toLowerCase())) {
          throw new ErrorReclamo('DESTINO_NO_PERMITIDO');
        }
      }
      intentos.push(msg);
      // Misma clave de idempotencia: no se envía dos veces.
      const previo = porClave.get(msg.claveIdempotencia);
      if (previo) return { id: previo.id };

      const registro: CorreoRegistrado = { ...msg, id: `falso_${enviados.length + 1}`, cancelado: false };
      enviados.push(registro);
      porClave.set(msg.claveIdempotencia, registro);
      if (!opciones.silencioso) {
        const adjuntos = (msg.adjuntos ?? []).map(a => a.nombre).join(', ') || 'sin adjuntos';
        const cuando = msg.programarPara ? ` · programado para ${msg.programarPara.toISOString()}` : '';
        // Sin destinatarios en el registro del servidor: una dirección de correo es un dato personal.
        console.log(`[correo falso] ${registro.id} · «${msg.asunto}» · ${adjuntos}${cuando}`);
      }
      return { id: registro.id };
    },
    async cancelar(id) {
      const registro = enviados.find(c => c.id === id);
      if (registro) registro.cancelado = true;
      if (!opciones.silencioso) console.log(`[correo falso] ${id} cancelado`);
    },
  };
}

// --- Transcripción y límites --------------------------------------------------

export function crearTranscripcionFija(texto: string = RELATO_EJEMPLO): ServicioTranscripcion {
  return { transcribir: async () => texto };
}

export function crearLimitesAbiertos(): ServicioLimites {
  return { permitir: async () => true };
}

// --- PDF ----------------------------------------------------------------------

/** Helvetica estándar solo codifica WinAnsi: se normalizan comillas y rayas, y se quita el resto. */
export function aWinAnsi(texto: string): string {
  return texto
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA1-\xFF\n]/g, '');
}

function cortar(texto: string, fuente: PDFFont, tamano: number, ancho: number): string[] {
  const lineas: string[] = [];
  for (const parrafo of texto.split('\n')) {
    let linea = '';
    for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
      const candidata = linea ? `${linea} ${palabra}` : palabra;
      if (linea && fuente.widthOfTextAtSize(candidata, tamano) > ancho) {
        lineas.push(linea);
        linea = palabra;
      } else {
        linea = candidata;
      }
    }
    lineas.push(linea);
  }
  return lineas;
}

/**
 * PDF simple y determinista (tamaño carta, Helvetica, con salto de página). El definitivo es del paquete 3.
 * Solo usa datos que no cambian después de generar la carta (`carta.fecha`, `creadoEn`, persona, carta):
 * el adjunto, un reintento y una descarga posterior dan los mismos bytes.
 */
export function crearPdfSimple(): ServicioPdf {
  return {
    async generar(caso: Caso) {
      if (caso.envio?.pdfBase64 && caso.envio.cartaVersion === caso.carta?.version) return new Uint8Array(Buffer.from(caso.envio.pdfBase64, 'base64'));
      if (!caso.carta) throw new ErrorReclamo('ESTADO_INVALIDO');
      const contenido = obtenerModuloTipo(caso.tipo).documento(caso, caso.carta);
      const doc = await PDFDocument.create({ updateMetadata: false });
      const fija = new Date(caso.creadoEn);
      doc.setTitle(aWinAnsi(contenido.titulo));
      doc.setProducer('Reclamo Listo');
      doc.setCreator('Reclamo Listo');
      doc.setCreationDate(fija);
      doc.setModificationDate(fija);

      const normal = await doc.embedFont(StandardFonts.Helvetica);
      const negrita = await doc.embedFont(StandardFonts.HelveticaBold);
      const [anchoPagina, altoPagina] = [612, 792];
      const margen = 64;
      const ancho = anchoPagina - margen * 2;
      let pagina = doc.addPage([anchoPagina, altoPagina]);
      let y = altoPagina - margen;

      const escribir = (texto: string, o: { fuente?: PDFFont; tamano?: number; espacio?: number } = {}) => {
        const fuente = o.fuente ?? normal;
        const tamano = o.tamano ?? 11;
        for (const linea of cortar(aWinAnsi(texto), fuente, tamano, ancho)) {
          if (y < margen + tamano) {
            pagina = doc.addPage([anchoPagina, altoPagina]);
            y = altoPagina - margen;
          }
          pagina.drawText(linea, { x: margen, y, size: tamano, font: fuente });
          y -= tamano * 1.45;
        }
        y -= o.espacio ?? 8;
      };

      escribir(contenido.titulo, { fuente: negrita, tamano: 16, espacio: 4 });
      escribir(`${caso.pais === 'MX' ? 'México' : 'Chile'}, ${fechaLarga(caso.carta.fecha)}`, { espacio: 14 });
      escribir(caso.carta.destinatario, { fuente: negrita });
      escribir(`Asunto: ${caso.carta.asunto}`, { espacio: 14 });
      for (const parrafo of contenido.parrafos) escribir(parrafo, { espacio: 10 });
      escribir('Atentamente,', { espacio: 2 });
      escribir((caso.persona?.nombre ?? '[Tu nombre]'), { fuente: negrita, espacio: 0 });
      escribir((caso.persona?.correo ?? ''), { espacio: 24 });
      escribir(avisoLegalDe(caso.tipo), { tamano: 8, espacio: 0 });

      return doc.save({ useObjectStreams: false });
    },
  };
}
