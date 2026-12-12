type Props = {
  /** «tu ticket», «tu pase de abordar». */
  adjunto: string;
  /** Día del recordatorio, ya redactado: «5 de enero». */
  recordatorio: string;
};

/**
 * «Al aprobar, voy a:» (libro de marca 2.0): lo que pasa al tocar el botón, en el mismo orden en que ocurre.
 * Se ve en celular y en escritorio. Son los tres pasos del envío que ya existen; no agrega ninguno.
 */
export function AlAprobar({ adjunto, recordatorio }: Props) {
  return (
    <section aria-labelledby="titulo-al-aprobar" className="flex flex-col gap-1.5 text-[15px]">
      <h2 id="titulo-al-aprobar" className="font-sans text-[15px] leading-snug font-bold tracking-normal">Al aprobar, voy a:</h2>
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-muted marker:font-bold marker:text-text">
        <li>Generar el PDF de tu carta.</li>
        <li>Enviarla por correo, con {adjunto} adjunto.</li>
        <li>Recordarte el {recordatorio} que revises si te respondieron.</li>
      </ol>
    </section>
  );
}
