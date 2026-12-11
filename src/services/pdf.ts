// PDF de la carta (docs/spec/02-arquitectura.md, sección 7). Tamaño carta, Helvetica estándar,
// corte de líneas propio con salto de página, y bytes deterministas: solo usa datos que no cambian
// después de generar la carta (`carta`, `hechos`, `persona`, `creadoEn`). El adjunto del correo,
// un reintento y una descarga posterior dan la misma huella.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import { AVISO_LEGAL, ErrorReclamo, parrafosCarta, type Caso, type ServicioPdf } from '@/contracts';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';
import { PAISES } from '@/lib/paises';

export const PAGINA = { ancho: 612, alto: 792, margen: 72 } as const;
const ANCHO_UTIL = PAGINA.ancho - PAGINA.margen * 2;
const INTERLINEA = 1.45;
const BASE_PIE = 44;
const TAMANO_PIE = 8;
const ANCHO_ETIQUETA = 122;

const TINTA = rgb(0.1, 0.1, 0.12);
const GRIS = rgb(0.38, 0.38, 0.42);
const LINEA = rgb(0.78, 0.78, 0.82);

/**
 * Helvetica estándar solo codifica WinAnsi. Se normalizan comillas, rayas y espacios especiales,
 * y se elimina lo que no se puede escribir (emojis, otros alfabetos). Tildes, ñ, ¿ y ¡ se conservan.
 */
export function aWinAnsi(texto: string): string {
  return texto
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[“”„‟«»″]/g, '"')
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[‐‑‒–—―−]/g, '-')
    .replace(/…/g, '...')
    .replace(/[•·‣]/g, '-')
    .replace(/[\t  -   　]/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF\n]/g, '');
}

/**
 * Corta un texto en líneas que caben en `ancho`. Corta entre palabras; una palabra más ancha
 * que la línea se parte por caracteres. Ninguna línea devuelta supera `ancho`.
 */
export function cortarLineas(texto: string, medir: (t: string) => number, ancho: number): string[] {
  const lineas: string[] = [];
  for (const parrafo of texto.split('\n')) {
    let linea = '';
    for (const palabra of parrafo.split(/ +/).filter(Boolean)) {
      let resto = palabra;
      // La palabra sola no cabe: se parte.
      while (medir(resto) > ancho) {
        if (linea) {
          lineas.push(linea);
          linea = '';
        }
        let corte = 1;
        while (corte < resto.length && medir(resto.slice(0, corte + 1)) <= ancho) corte += 1;
        lineas.push(resto.slice(0, corte));
        resto = resto.slice(corte);
      }
      if (!resto) continue;
      const candidata = linea ? `${linea} ${resto}` : resto;
      if (linea && medir(candidata) > ancho) {
        lineas.push(linea);
        linea = resto;
      } else {
        linea = candidata;
      }
    }
    lineas.push(linea);
  }
  return lineas;
}

type Estilo = { fuente: PDFFont; tamano: number; color?: ReturnType<typeof rgb> };

export function crearServicioPdf(): ServicioPdf {
  return {
    async generar(caso: Caso) {
      if (caso.envio?.pdfBase64 && caso.envio.cartaVersion === caso.carta?.version) return new Uint8Array(Buffer.from(caso.envio.pdfBase64, 'base64'));
      const carta = caso.carta;
      if (!carta) throw new ErrorReclamo('ESTADO_INVALIDO');

      // Sin fechas variables en los metadatos: la huella depende solo del contenido.
      const doc = await PDFDocument.create({ updateMetadata: false });
      const fija = new Date(caso.creadoEn);
      doc.setTitle('Reclamo de consumo');
      doc.setAuthor(aWinAnsi((caso.persona?.nombre ?? '[Tu nombre]')));
      doc.setSubject(aWinAnsi(carta.asunto));
      doc.setProducer('Reclamo Listo');
      doc.setCreator('Reclamo Listo');
      doc.setLanguage('es');
      doc.setCreationDate(fija);
      doc.setModificationDate(fija);

      const normal = await doc.embedFont(StandardFonts.Helvetica);
      const negrita = await doc.embedFont(StandardFonts.HelveticaBold);

      const lineasPie = cortarLineas(aWinAnsi(AVISO_LEGAL), t => normal.widthOfTextAtSize(t, TAMANO_PIE), ANCHO_UTIL);
      const altoLineaPie = TAMANO_PIE * 1.35;
      const topePie = BASE_PIE + lineasPie.length * altoLineaPie + 10;
      const limiteInferior = topePie + 14;
      const arriba = PAGINA.alto - PAGINA.margen;

      let pagina: PDFPage = doc.addPage([PAGINA.ancho, PAGINA.alto]);
      let y = arriba;

      const saltar = () => {
        pagina = doc.addPage([PAGINA.ancho, PAGINA.alto]);
        y = arriba;
      };
      /** Deja espacio para `alto`; si no cabe en lo que queda, pasa a otra página. */
      const asegurar = (alto: number) => {
        if (y - alto < limiteInferior) saltar();
      };
      const altoLinea = (tamano: number) => tamano * INTERLINEA;

      const dibujar = (texto: string, x: number, e: Estilo) => {
        if (texto) pagina.drawText(texto, { x, y, size: e.tamano, font: e.fuente, color: e.color ?? TINTA });
      };

      /** Escribe un bloque con corte de líneas. `x` y `ancho` permiten columnas. */
      const bloque = (texto: string, e: Estilo, o: { x?: number; ancho?: number; despues?: number } = {}) => {
        const x = o.x ?? PAGINA.margen;
        const lineas = cortarLineas(aWinAnsi(texto), t => e.fuente.widthOfTextAtSize(t, e.tamano), o.ancho ?? ANCHO_UTIL);
        for (const linea of lineas) {
          asegurar(altoLinea(e.tamano));
          y -= altoLinea(e.tamano);
          dibujar(linea, x, e);
        }
        y -= o.despues ?? 0;
      };

      const regla = (despues: number) => {
        y -= 8;
        pagina.drawLine({
          start: { x: PAGINA.margen, y }, end: { x: PAGINA.ancho - PAGINA.margen, y }, thickness: 0.75, color: LINEA,
        });
        y -= despues;
      };

      const cuerpo: Estilo = { fuente: normal, tamano: 11 };
      const fuerte: Estilo = { fuente: negrita, tamano: 11 };
      const etiqueta: Estilo = { fuente: negrita, tamano: 9, color: GRIS };

      // Encabezado, lugar y fecha.
      bloque('Reclamo de consumo', { fuente: negrita, tamano: 18 });
      regla(6);
      const lugarFecha = aWinAnsi(`${PAISES[caso.pais ?? caso.hechos?.pais ?? 'MX'].nombre}, ${fechaLarga(carta.fecha)}`);
      y -= altoLinea(cuerpo.tamano);
      dibujar(lugarFecha, PAGINA.ancho - PAGINA.margen - normal.widthOfTextAtSize(lugarFecha, cuerpo.tamano), cuerpo);
      y -= 14;

      // Destinatario y asunto.
      bloque('PARA', etiqueta);
      bloque(carta.destinatario, fuerte, { despues: 8 });
      bloque('ASUNTO', etiqueta);
      bloque(carta.asunto, fuerte, { despues: 6 });

      // Datos de la compra.
      const h = caso.hechos;
      if (h) {
        const filas: [string, string][] = [
          ['Tienda', h.tienda],
          ['Producto', h.producto],
          ['Fecha de compra', fechaLarga(h.fechaCompra)],
          ['Fecha de recepción', fechaLarga(h.fechaRecepcion)],
          ...(h.precio !== null ? [['Monto pagado', montoConMoneda(h.precio, h.moneda)] as [string, string]] : []),
          ...(h.folio ? [[`Folio del ${PAISES[caso.pais ?? caso.hechos?.pais ?? 'MX'].comprobante}`, h.folio] as [string, string]] : []),
        ];
        const valor: Estilo = { fuente: normal, tamano: 10 };
        const xValor = PAGINA.margen + ANCHO_ETIQUETA;
        asegurar(altoLinea(etiqueta.tamano) + altoLinea(valor.tamano) + 16);
        regla(4);
        bloque('DATOS DE LA COMPRA', etiqueta, { despues: 2 });
        for (const [nombre, dato] of filas) {
          asegurar(altoLinea(valor.tamano));
          const inicio = y;
          const paginaInicio = pagina;
          bloque(dato, valor, { x: xValor, ancho: ANCHO_UTIL - ANCHO_ETIQUETA });
          // La etiqueta va a la altura de la primera línea del valor.
          const [yFin, paginaFin] = [y, pagina];
          pagina = paginaInicio;
          y = inicio - altoLinea(valor.tamano);
          dibujar(aWinAnsi(nombre), PAGINA.margen, { fuente: normal, tamano: 10, color: GRIS });
          pagina = paginaFin;
          y = yFin;
        }
        regla(10);
      } else {
        y -= 10;
      }

      // Texto de la carta: los mismos párrafos que la pantalla y el correo.
      for (const parrafo of parrafosCarta(carta)) bloque(parrafo, cuerpo, { despues: 10 });

      // Firma: no se separa del nombre.
      asegurar(altoLinea(11) * 3 + 10);
      y -= 8;
      bloque('Atentamente,', cuerpo, { despues: 4 });
      bloque((caso.persona?.nombre ?? '[Tu nombre]'), fuerte);
      bloque((caso.persona?.correo ?? ''), { fuente: normal, tamano: 10, color: GRIS });

      // Pie con el aviso legal y el número de página, en todas las páginas.
      const paginas = doc.getPages();
      paginas.forEach((p, i) => {
        p.drawLine({
          start: { x: PAGINA.margen, y: topePie }, end: { x: PAGINA.ancho - PAGINA.margen, y: topePie }, thickness: 0.5, color: LINEA,
        });
        lineasPie.forEach((linea, n) => {
          p.drawText(linea, {
            x: PAGINA.margen, y: topePie - 10 - TAMANO_PIE - n * altoLineaPie + 2, size: TAMANO_PIE, font: normal, color: GRIS,
          });
        });
        const numero = aWinAnsi(`Página ${i + 1} de ${paginas.length}`);
        p.drawText(numero, {
          x: PAGINA.ancho - PAGINA.margen - normal.widthOfTextAtSize(numero, TAMANO_PIE),
          y: BASE_PIE - altoLineaPie, size: TAMANO_PIE, font: normal, color: GRIS,
        });
      });

      return doc.save({ useObjectStreams: false });
    },
  };
}
