type Props = {
  pasos: readonly string[];
  titulo: 'h2' | 'h3';
  idTitulo: string;
};

/** Los pasos para presentar el trámite, numerados (.nums del boceto). */
export function PasosTramite({ pasos, titulo: Titulo, idTitulo }: Props) {
  return (
    <section aria-labelledby={idTitulo} className="flex flex-col gap-2.5">
      <Titulo id={idTitulo} className="font-sans text-[13px] leading-tight font-bold tracking-[0.06em] text-muted uppercase">
        Pasos
      </Titulo>
      <ol className="flex flex-col gap-2 text-[15px]">
        {pasos.map((p, i) => (
          <li key={p} className="grid grid-cols-[26px_minmax(0,1fr)] gap-2.5">
            <span aria-hidden className="grid size-[26px] place-items-center rounded-full bg-surface-2 text-[14px] font-bold">
              {i + 1}
            </span>
            <span className="pt-0.5">{p}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
