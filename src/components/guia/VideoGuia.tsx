import { TRANSCRIPCION } from './transcripcion';

/** El video de la guía, con póster, subtítulos en español y la transcripción plegable. No se descarga hasta darle play. */
export function VideoGuia() {
  return (
    <section id="video" aria-label="Video" className="grid scroll-mt-6 gap-3">
      <video
        controls
        playsInline
        preload="none"
        poster="/video/poster.jpg"
        aria-label="Video: Reclamo Listo en dos minutos"
        className="aspect-video w-full rounded-2xl border border-line bg-surface-2"
      >
        <source src="/video/reclamo-listo.mp4" type="video/mp4" />
        <track kind="captions" src="/video/reclamo-listo.es.vtt" srcLang="es" label="Español" />
      </video>
      <p className="text-sm text-muted">
        Dura menos de dos minutos. No tiene locución: trae música, una nota de voz y subtítulos en español. El caso es de
        demostración y sus datos son ficticios.
      </p>
      <details className="rl-card group px-4 lg:px-5">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-bold [&::-webkit-details-marker]:hidden">
          Transcripción
          <span aria-hidden className="text-muted transition-transform group-open:rotate-45 motion-reduce:transition-none">
            +
          </span>
        </summary>
        <ol className="grid gap-2 border-t border-line py-4">
          {TRANSCRIPCION.map(({ minuto, texto }) => (
            <li key={minuto} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-2">
              <span className="font-mono text-sm leading-6 text-muted">{minuto}</span>
              <span>{texto}</span>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
