import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { AVISO_LEGAL, Caso, parrafosCarta } from '@/contracts';
import { casoEjemplo, casoEjemploEnviado } from '@/fakes';
import { aWinAnsi, cortarLineas, crearServicioPdf } from '@/services';
import { PAGINA } from '@/services/pdf';

const pdf = crearServicioPdf();
const huella = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

it.each(['4111111111111111', '11.111.111-1', 'TEST900101ABC', 'https://example.com/private'])('excluye el folio sensible %s del PDF completo', async folio => {
  const ejemplo = casoEjemplo();
  const caso = casoEjemplo({ hechos: { ...ejemplo.hechos!, folio } });
  const texto = todo(extraer(await pdf.generar(caso)));
  expect(texto).not.toContain(folio);
  expect(texto).not.toContain('Folio del');
});

it('conserva un folio de compra legítimo en el PDF', async () => {
  const ejemplo = casoEjemplo();
  const caso = casoEjemplo({ hechos: { ...ejemplo.hechos!, folio: 'TCK-123456' } });
  expect(todo(extraer(await pdf.generar(caso)))).toContain('TCK-123456');
});

type Trozo = { texto: string; x: number; y: number; tamano: number; fuente: string };

/** Lee los textos dibujados en cada página: descomprime los flujos y decodifica los operadores de texto. */
function extraer(bytes: Uint8Array): Trozo[][] {
  const crudo = Buffer.from(bytes);
  const texto = crudo.toString('latin1');
  const paginas: Trozo[][] = [];
  const flujo = /stream\r?\n/g;
  for (let m = flujo.exec(texto); m; m = flujo.exec(texto)) {
    const inicio = m.index + m[0].length;
    const fin = texto.indexOf('endstream', inicio);
    let contenido: string;
    try {
      contenido = inflateSync(crudo.subarray(inicio, fin)).toString('latin1');
    } catch {
      continue;
    }
    if (!contenido.includes(' Tj')) continue;
    const trozos: Trozo[] = [];
    for (const bloque of contenido.split('BT').slice(1)) {
      const tf = /\/(\S+) ([\d.]+) Tf/.exec(bloque);
      const tm = /1 0 0 1 (-?[\d.]+) (-?[\d.]+) Tm/.exec(bloque);
      const tj = /<([0-9A-Fa-f]*)> Tj/.exec(bloque);
      if (!tf || !tm || !tj) continue;
      trozos.push({
        texto: Buffer.from(tj[1] ?? '', 'hex').toString('latin1'),
        x: Number(tm[1]), y: Number(tm[2]), tamano: Number(tf[2]), fuente: tf[1] ?? '',
      });
    }
    paginas.push(trozos);
  }
  return paginas;
}

const todo = (paginas: Trozo[][]) => paginas.flat().map(t => t.texto).join(' ');

/** Un texto de exactamente `n` caracteres, con tildes y palabras de largo normal. */
function relleno(n: number, base = 'La pantalla dejó de encender y el técnico señaló que no tenía reparación. '): string {
  return base.repeat(Math.ceil(n / base.length)).slice(0, n).trimEnd().padEnd(n, 'a');
}

function casoMaximo(): Caso {
  const c = casoEjemplo();
  return Caso.parse({
    ...c,
    persona: { nombre: relleno(80, 'María Fernández Núñez '), correo: `${'a'.repeat(60)}@${'b'.repeat(60)}.example.com` },
    hechos: { ...c.hechos!, tienda: relleno(120, 'Tiendas Departamentales '), producto: relleno(160, 'Pantalla LED 55" 4K '), folio: 'F'.repeat(60) },
    carta: {
      ...c.carta!,
      asunto: relleno(120, 'Reclamo por pantalla que dejó de encender '),
      destinatario: relleno(160, 'Atención a clientes de la tienda '),
      bloqueCompra: relleno(400),
      parrafoFalla: relleno(500),
      bloqueLey: relleno(900, 'El artículo 92 de la Ley Federal de Protección al Consumidor establece el derecho a la reposición. '),
      parrafoPeticion: relleno(400, 'Solicito el cambio del producto por uno nuevo o la devolución de lo pagado. '),
    },
  });
}

describe('PDF de la carta', () => {
  it('el caso de ejemplo cabe en una página carta, con encabezado, datos de la compra, carta, firma y aviso legal', async () => {
    const caso = casoEjemplo();
    const bytes = await pdf.generar(caso);
    expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');

    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    expect(doc.getTitle()).toBe('Reclamo de consumo');

    const paginas = extraer(bytes);
    expect(paginas).toHaveLength(1);
    const texto = todo(paginas);
    for (const esperado of [
      'Reclamo de consumo', 'México, 12 de diciembre de 2026', 'Atención a clientes Coppel',
      'Reclamo por pantalla LED 55" 4K Vista V55U', 'Coppel', '21 de noviembre de 2026', '23 de noviembre de 2026',
      '$8,999.00 MXN', '0045127', 'Fecha de recepción', 'Atentamente,', 'Mariana Torres', 'mariana@example.com',
      'Página 1 de 1', 'Agradeceré su respuesta por escrito dentro de 5 días hábiles.',
    ]) expect(texto).toContain(esperado);

    // El texto de la carta y el aviso legal están completos, palabra por palabra.
    const sinEspacios = (t: string) => t.replace(/\s+/g, '');
    for (const parrafo of [...parrafosCarta(caso.carta!), AVISO_LEGAL]) {
      expect(sinEspacios(texto)).toContain(sinEspacios(parrafo));
    }
  });

  it('conserva tildes, ñ, ¿ y ¡ en el texto extraído', async () => {
    const caso = casoEjemplo();
    caso.persona = { ...caso.persona!, nombre: 'Íñigo Peña Güemes' };
    caso.carta = { ...caso.carta!, parrafoFalla: '¿Cómo es posible? ¡La pantalla dejó de encender! Año, niño, pingüino, MAÑANA, ÁÉÍÓÚ áéíóú Ü.' };
    const texto = todo(extraer(await pdf.generar(caso)));
    expect(texto).toContain('¿Cómo es posible? ¡La pantalla dejó de encender! Año, niño, pingüino, MAÑANA, ÁÉÍÓÚ áéíóú Ü.');
    expect(texto).toContain('Íñigo Peña Güemes');
    expect(texto).toContain('artículo 82 de la Ley Federal de Protección al Consumidor');
  });

  it('emojis, comillas tipográficas y otros caracteres fuera de WinAnsi no lo rompen', async () => {
    expect(aWinAnsi('“¿Señor?” ¡Atención! — año… 😀')).toBe('"¿Señor?" ¡Atención! - año... ');
    expect(aWinAnsi('‘uno’ «dos» tres cuatro\tcinco • seis 日本語 €')).toBe('\'uno\' "dos" tres cuatro cinco - seis  ');
    expect(aWinAnsi('año café')).toBe('año café'); // tildes escritas como letra + marca
    expect(aWinAnsi('uno\r\ndos')).toBe('uno\ndos');

    const caso = casoEjemplo();
    caso.persona = { ...caso.persona!, nombre: 'Mariana “Mari” Torres 🙂' };
    caso.carta = {
      ...caso.carta!,
      asunto: 'Reclamo — pantalla de 55″ 📺',
      parrafoFalla: 'La pantalla «dejó de encender»… 😡 y nadie respondió – ni por teléfono.\nSegunda línea ‘citada’.',
    };
    const texto = todo(extraer(await pdf.generar(caso)));
    expect(texto).toContain('Mariana "Mari" Torres');
    expect(texto).toContain('Reclamo - pantalla de 55"');
    expect(texto).toContain('La pantalla "dejó de encender"... y nadie respondió - ni por teléfono.');
    expect(texto).toContain("Segunda línea 'citada'.");
  });

  it('con todos los campos en su tope pagina sin cortar líneas ni perder texto', async () => {
    const caso = casoMaximo();
    const bytes = await pdf.generar(caso);
    const doc = await PDFDocument.load(bytes);
    const paginas = extraer(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(1);
    expect(paginas).toHaveLength(doc.getPageCount());

    // Ninguna línea se sale de los márgenes ni invade el pie.
    const medida = await PDFDocument.create();
    const fuentes = {
      normal: await medida.embedFont(StandardFonts.Helvetica),
      negrita: await medida.embedFont(StandardFonts.HelveticaBold),
    };
    const derecha = PAGINA.ancho - PAGINA.margen;
    paginas.forEach((trozos, i) => {
      const pie = trozos.filter(t => t.tamano === 8);
      const cuerpo = trozos.filter(t => t.tamano !== 8);
      expect(pie.map(t => t.texto).join(' ')).toContain(`Página ${i + 1} de ${paginas.length}`);
      const topePie = Math.max(...pie.map(t => t.y + t.tamano));
      expect(cuerpo.length).toBeGreaterThan(0);
      for (const t of trozos) {
        // No se sabe qué nombre interno recibió cada fuente: debe caber con alguna de las dos.
        const anchos = Object.values(fuentes).map(f => f.widthOfTextAtSize(t.texto, t.tamano));
        expect(t.x).toBeGreaterThanOrEqual(PAGINA.margen);
        expect(t.x + Math.min(...anchos)).toBeLessThanOrEqual(derecha + 0.01);
        expect(t.y).toBeGreaterThan(30);
        expect(t.y + t.tamano).toBeLessThanOrEqual(PAGINA.alto - PAGINA.margen + 0.01);
      }
      for (const t of cuerpo) expect(t.y).toBeGreaterThan(topePie);
    });

    // No se pierde ni una palabra de la carta.
    const sinEspacios = (t: string) => t.replace(/\s+/g, '');
    // Sin el pie: un párrafo puede seguir en la página siguiente.
    const texto = sinEspacios(todo(paginas.map(p => p.filter(t => t.tamano !== 8))));
    for (const parrafo of parrafosCarta(caso.carta!)) expect(texto).toContain(sinEspacios(parrafo));
    for (const dato of [caso.carta!.asunto, caso.carta!.destinatario, caso.hechos!.tienda, caso.hechos!.producto, caso.hechos!.folio!, caso.persona!.nombre, caso.persona!.correo]) {
      expect(texto).toContain(sinEspacios(dato));
    }
  });

  it('cortarLineas: ninguna línea supera el ancho, tampoco con una palabra sin espacios', () => {
    const medir = (t: string) => t.length * 10;
    expect(cortarLineas('uno dos tres cuatro', medir, 80)).toEqual(['uno dos', 'tres', 'cuatro']);
    expect(cortarLineas('a\n\nb', medir, 80)).toEqual(['a', '', 'b']);
    expect(cortarLineas('abcdefghijklmnopqrstuvwxyz fin', medir, 80)).toEqual(['abcdefgh', 'ijklmnop', 'qrstuvwx', 'yz fin']);
    expect(cortarLineas('hola abcdefghijkl', medir, 80)).toEqual(['hola', 'abcdefgh', 'ijkl']);
    const lineas = cortarLineas(`${'palabra '.repeat(40)}${'x'.repeat(300)} final`, medir, 150);
    expect(lineas.every(l => medir(l) <= 150)).toBe(true);
    expect(lineas.join('').replace(/ /g, '')).toBe(`${'palabra'.repeat(40)}${'x'.repeat(300)}final`);
  });

  it('dos generaciones dan la misma huella, y no cambia con lo que pasa después de aprobar', async () => {
    const [a, b] = await Promise.all([pdf.generar(casoEjemplo()), pdf.generar(casoEjemplo())]);
    expect(huella(a)).toBe(huella(b));
    // Enviado, con seguimiento y otra fecha de actualización: el mismo PDF.
    const despues = await crearServicioPdf().generar(casoEjemploEnviado({ actualizadoEn: '2026-12-20T10:00:00.000Z' }));
    expect(huella(despues)).toBe(huella(a));
    expect(huella(await pdf.generar(casoMaximo()))).toBe(huella(await pdf.generar(casoMaximo())));

    // Otra versión de la carta (otra fecha u otro texto) sí cambia la huella.
    const otraFecha = casoEjemplo();
    otraFecha.carta = { ...otraFecha.carta!, fecha: '2026-12-13' };
    expect(huella(await pdf.generar(otraFecha))).not.toBe(huella(a));
  });

  it('sin carta lanza ESTADO_INVALIDO', async () => {
    const caso = casoEjemplo({ estado: 'procesando', carta: null });
    await expect(pdf.generar(caso)).rejects.toMatchObject({ codigo: 'ESTADO_INVALIDO' });
  });
});
