'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Check, CircleCheck, ImageIcon, LoaderCircle, Upload } from 'lucide-react';
import type { FotoEntrada } from './motorEntrada';
import { AYUDA_SUBIDA, LEYENDO } from './textosEntrada';
import css from './ZonaFoto.module.css';

type Props = {
  foto: FotoEntrada;
  /** Vista previa local de la foto elegida. */
  miniatura: string | null;
  /** Qué leímos: «Ticket de Tienda Centro por $8,999.00». */
  resumen: string | null;
  /** País y señales de la lectura, como etiquetas. */
  senales: readonly string[];
  onArchivo: (archivo: File) => void;
  onNoEsEso: () => void;
  deshabilitado?: boolean;
};

/** Primera imagen de una lista de archivos del portapapeles o de lo arrastrado. */
function primeraImagen(lista: FileList | null | undefined): File | null {
  if (!lista) return null;
  return Array.from(lista).find(a => a.type.startsWith('image/') || /\.(heic|heif)$/i.test(a.name)) ?? null;
}

/**
 * Celular: puntero grueso sin uno fino (media query `(pointer: coarse) and (not (any-pointer: fine))`,
 * escrita como variante de Tailwind en las clases). Una tableta con teclado y trackpad ve las dos opciones.
 *
 * Cómo entra la foto (01 §2.1). En celular (`pointer: coarse`), «Tomar foto» abre la cámara
 * directo con `capture="environment"` y «Elegir de mis fotos» abre la galería. En escritorio:
 * arrastrar a cualquier parte de la página, pegar con Ctrl+V o elegir un archivo.
 */
export function ZonaFoto({ foto, miniatura, resumen, senales, onArchivo, onNoEsEso, deshabilitado = false }: Props) {
  const camara = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const recibir = useRef(onArchivo);
  const apagado = useRef(deshabilitado);

  useEffect(() => {
    recibir.current = onArchivo;
    apagado.current = deshabilitado;
  }, [onArchivo, deshabilitado]);

  // Pegar en cualquier parte del inicio y soltar en toda la página.
  useEffect(() => {
    const pegar = (e: ClipboardEvent) => {
      const imagen = primeraImagen(e.clipboardData?.files);
      if (!imagen || apagado.current) return; // texto: se pega donde corresponde
      e.preventDefault();
      recibir.current(imagen);
    };
    const encima = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      setArrastrando(true);
    };
    const fuera = (e: DragEvent) => {
      if (e.relatedTarget === null) setArrastrando(false);
    };
    const soltar = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      setArrastrando(false);
      const imagen = primeraImagen(e.dataTransfer.files);
      if (imagen && !apagado.current) recibir.current(imagen);
    };
    document.addEventListener('paste', pegar);
    window.addEventListener('dragover', encima);
    window.addEventListener('dragleave', fuera);
    window.addEventListener('drop', soltar);
    return () => {
      document.removeEventListener('paste', pegar);
      window.removeEventListener('dragover', encima);
      window.removeEventListener('dragleave', fuera);
      window.removeEventListener('drop', soltar);
    };
  }, []);

  const elegido = (entrada: HTMLInputElement | null) => {
    const archivo = entrada?.files?.[0];
    if (entrada) entrada.value = ''; // permite elegir el mismo archivo otra vez
    if (archivo) onArchivo(archivo);
  };

  const entradas = (
    <>
      <input
        ref={camara}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        data-entrada="camara"
        disabled={deshabilitado}
        onChange={e => elegido(e.currentTarget)}
      />
      <input
        ref={galeria}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        data-entrada="galeria"
        disabled={deshabilitado}
        onChange={e => elegido(e.currentTarget)}
      />
    </>
  );

  if (foto.fase === 'subiendo' || foto.fase === 'leida') {
    const leida = foto.fase === 'leida';
    return (
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5 rounded-lg border border-line bg-surface p-3">
        {entradas}
        {miniatura ? (
          <span className={css.marcoFoto}>
            {/* Vista previa local de la foto elegida: no pasa por el optimizador de imágenes. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={miniatura} alt="Tu foto" className={`h-24 w-[76px] shrink-0 rounded-[8px] border border-line bg-paper object-cover ${css.miniatura}`} />
            {!leida && <span aria-hidden className={css.escaneo} />}
            {leida && (
              <span aria-hidden className={css.visto}>
                <Check strokeWidth={3} />
              </span>
            )}
          </span>
        ) : (
          <span aria-hidden className="grid h-24 w-[76px] place-items-center rounded-[8px] border border-line bg-surface-2 text-muted">
            <ImageIcon className="size-7" />
          </span>
        )}
        <div className="grid min-w-0 gap-1">
          {leida ? (
            <span className="rl-chip rl-chip--done justify-self-start">
              <CircleCheck aria-hidden />
              Foto leída
            </span>
          ) : (
            <span className="rl-chip rl-chip--prep justify-self-start">
              <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
              {LEYENDO}
            </span>
          )}
          {leida && resumen && <b className="mt-1 block text-pretty">{resumen}</b>}
          {leida && senales.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Lo que leímos">
              {senales.map(s => (
                <li key={s} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm text-muted">
                  {s}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-x-4">
            {leida && (
              <button type="button" className="inline-flex min-h-11 items-center font-bold text-primary underline-offset-4 hover:underline" onClick={onNoEsEso} disabled={deshabilitado}>
                No es eso
              </button>
            )}
            <button
              type="button"
              className="inline-flex min-h-11 items-center font-bold text-primary underline-offset-4 hover:underline"
              onClick={() => galeria.current?.click()}
              disabled={deshabilitado}
            >
              Cambiar foto
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {entradas}
      <div
        className={css.ventana}
        data-zona="arrastre"
        data-arrastrando={arrastrando ? '' : undefined}
      >
        <span aria-hidden className={css.icono}>
          <Upload />
        </span>
        <p className="max-w-[38ch] text-[17px]">
          <b>Arrastra tu foto aquí</b>, pégala con <kbd className={css.tecla}>Ctrl</kbd> + <kbd className={css.tecla}>V</kbd> o elige un archivo.
        </p>
        <button type="button" className="rl-btn rl-btn--primary" onClick={() => galeria.current?.click()} disabled={deshabilitado}>
          <ImageIcon aria-hidden />
          Elegir archivo
        </button>
        <p className="rl-help">Ticket, boleta, captura de un correo, pase de abordar o estado de cuenta. {AYUDA_SUBIDA}</p>
      </div>
      <div className="hidden gap-2 [@media(pointer:coarse)_and_(not_(any-pointer:fine))]:grid" data-zona="camara">
        <button
          type="button"
          className={`rl-btn rl-btn--primary rl-btn--block ${css.tomar}`}
          onClick={() => camara.current?.click()}
          disabled={deshabilitado}
        >
          <Camera aria-hidden />
          Tomar foto
        </button>
        <button type="button" className={`rl-btn rl-btn--secondary rl-btn--block ${css.elegir}`} onClick={() => galeria.current?.click()} disabled={deshabilitado}>
          <ImageIcon aria-hidden />
          Elegir de mis fotos
        </button>
        <p className="rl-help text-center">{AYUDA_SUBIDA}</p>
      </div>
      {foto.fase === 'error' && (
        <p role="alert" className="rounded-md bg-error-bg px-3 py-2.5 font-bold text-error-fg">
          {foto.mensaje}
        </p>
      )}
    </div>
  );
}
