// Nombre con que baja el PDF de la carta: `reclamo-<tienda>.pdf`. Lo usan la ruta del PDF (Content-Disposition)
// y las pantallas que lo nombran, para que el texto diga el nombre del archivo que la persona va a tener.

/** El nombre genérico con que las plantillas guardadas se refieren al PDF. */
export const PDF_GENERICO = 'reclamo.pdf';

export function nombreArchivoPdf(tienda: string | null | undefined): string {
  const limpio = (tienda ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `reclamo-${limpio || 'tienda'}.pdf`;
}

/** «Carta de reclamo en PDF (reclamo.pdf)» → «… (reclamo-coppel.pdf)»: el nombre real del archivo descargado. */
export function conNombreRealDelPdf(documento: string, tienda: string | null | undefined): string {
  return documento.replace(`(${PDF_GENERICO})`, `(${nombreArchivoPdf(tienda)})`);
}
