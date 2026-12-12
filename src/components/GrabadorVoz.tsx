'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Mic, Play, Square, Trash2 } from 'lucide-react';
import {
  BITS_POR_SEGUNDO, MAXIMO_ALCANZADO, MAXIMO_SEGUNDOS, SIN_MICROFONO,
  armarNota, duracionTexto, elegirMime, type NotaDeVoz,
} from './grabacion';
import { Personaje } from './marca/Personaje';
import { pedirMicrofono } from './pedirMicrofono';

type Props = {
  nota: NotaDeVoz | null;
  onCambio: (nota: NotaDeVoz | null) => void;
  deshabilitado?: boolean;
  /**
   * `marca`: la presentación del libro de marca 2.0 (entrada única): botón «Hablarlo» con texto, fila de grabación
   * con Escucha y «Detener» escrito. Sin valor, el botón redondo del formulario anterior. La grabación es la misma.
   */
  variante?: 'clasico' | 'marca';
  /** Solo con `marca`: lo que va al lado de «Hablarlo» mientras no se graba (por ejemplo, «Escribirlo»). */
  junto?: ReactNode;
};

type Grabacion = { grabadora: MediaRecorder; microfono: MediaStream; inicio: number; partes: Blob[] };

function mimeDelNavegador(): string | null {
  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;
  return elegirMime(mime => MediaRecorder.isTypeSupported(mime));
}

export function GrabadorVoz({ nota, onCambio, deshabilitado = false, variante = 'clasico', junto }: Props) {
  // Si el navegador puede grabar solo se sabe después de montar.
  const [mime, setMime] = useState<string | null>(null);
  const [grabando, setGrabando] = useState(false);
  const [pidiendo, setPidiendo] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [escucha, setEscucha] = useState<string | null>(null);
  const grabacion = useRef<Grabacion | null>(null);
  const reloj = useRef<ReturnType<typeof setInterval> | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  // Falso desde que el componente sale de la pantalla: invalida un permiso que llegue después.
  const vigente = useRef(true);

  useEffect(() => {
    setMime(mimeDelNavegador());
  }, []);

  useEffect(() => {
    if (!nota) {
      setEscucha(null);
      return;
    }
    const url = URL.createObjectURL(nota.archivo);
    setEscucha(url);
    return () => URL.revokeObjectURL(url);
  }, [nota]);

  const soltar = () => {
    if (reloj.current !== null) clearInterval(reloj.current);
    reloj.current = null;
    grabacion.current?.microfono.getTracks().forEach(pista => pista.stop());
    grabacion.current = null;
  };

  // Al salir de la página se suelta el micrófono.
  useEffect(() => {
    vigente.current = true;
    return () => {
      vigente.current = false;
      const actual = grabacion.current;
      if (actual && actual.grabadora.state !== 'inactive') {
        actual.grabadora.onstop = null;
        actual.grabadora.stop();
      }
      if (reloj.current !== null) clearInterval(reloj.current);
      actual?.microfono.getTracks().forEach(pista => pista.stop());
    };
  }, []);

  const detener = () => {
    const actual = grabacion.current;
    if (actual && actual.grabadora.state !== 'inactive') actual.grabadora.stop();
  };

  const grabar = async () => {
    if (!mime || grabando || pidiendo) return;
    setError(null);
    setAviso(null);
    setPidiendo(true);
    onCambio(null); // la nota anterior deja de valer al empezar otra

    const permiso = await pedirMicrofono(() => navigator.mediaDevices.getUserMedia({ audio: true }), () => vigente.current);
    if (permiso.tipo === 'cancelada') return; // ya no hay pantalla: las pistas quedaron detenidas
    if (permiso.tipo === 'negado') {
      setError(SIN_MICROFONO);
      setPidiendo(false);
      return;
    }
    const { microfono } = permiso;

    let grabadora: MediaRecorder;
    try {
      grabadora = new MediaRecorder(microfono, { mimeType: mime, audioBitsPerSecond: BITS_POR_SEGUNDO });
    } catch {
      microfono.getTracks().forEach(pista => pista.stop());
      setError(SIN_MICROFONO);
      setPidiendo(false);
      return;
    }

    const actual: Grabacion = { grabadora, microfono, inicio: Date.now(), partes: [] };
    grabacion.current = actual;
    grabadora.ondataavailable = evento => {
      if (evento.data.size > 0) actual.partes.push(evento.data);
    };
    grabadora.onstop = () => {
      const duracion = (Date.now() - actual.inicio) / 1000;
      const lista = armarNota(actual.partes, grabadora.mimeType || mime, duracion);
      soltar();
      setGrabando(false);
      if (lista) onCambio(lista);
      else setError(SIN_MICROFONO);
    };
    grabadora.onerror = () => {
      grabadora.onstop = null;
      soltar();
      setGrabando(false);
      setError(SIN_MICROFONO);
    };

    grabadora.start(1000);
    setSegundos(0);
    setGrabando(true);
    setPidiendo(false);
    reloj.current = setInterval(() => {
      const transcurrido = (Date.now() - actual.inicio) / 1000;
      setSegundos(Math.min(transcurrido, MAXIMO_SEGUNDOS));
      if (transcurrido >= MAXIMO_SEGUNDOS) {
        setAviso(MAXIMO_ALCANZADO);
        detener();
      }
    }, 250);
  };

  const escuchar = () => {
    const reproductor = audio.current;
    if (!reproductor) return;
    reproductor.currentTime = 0;
    void reproductor.play().catch(() => undefined);
  };

  const descartar = () => {
    audio.current?.pause();
    setAviso(null);
    onCambio(null);
  };

  if (!mime) return variante === 'marca' && junto ? <div className="grid">{junto}</div> : null;

  if (variante === 'marca') {
    const iconoBoton = 'grid size-11 shrink-0 place-items-center rounded-full border-2 border-control bg-surface text-text hover:bg-surface-2 disabled:cursor-not-allowed disabled:border-line disabled:text-muted';
    return (
      <div className="flex flex-col gap-2.5">
        {grabando && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-lg bg-surface-2 p-3">
            <Personaje agente="escucha" tam={40} />
            <span aria-hidden className="size-3 shrink-0 rounded-full bg-rec motion-safe:animate-pulse" />
            <p role="timer" className="flex-1 font-bold whitespace-nowrap tabular-nums">Grabando… {duracionTexto(segundos)}</p>
            {/* Si no cabe al lado (celular angosto), «Detener» baja y ocupa el ancho. */}
            <button type="button" className="rl-btn rl-btn--secondary min-h-12 flex-1 basis-32 px-4" onClick={detener}>
              <Square aria-hidden className="fill-current" />
              Detener
            </button>
          </div>
        )}
        {!grabando && nota && (
          <div className="flex flex-wrap items-center gap-2.5 rounded-lg bg-done-bg p-3">
            <p className="mr-auto flex items-center gap-2 font-bold text-done-fg">
              <Check aria-hidden className="size-5 shrink-0" strokeWidth={3} />
              Nota de voz lista ({duracionTexto(nota.segundos)})
            </p>
            {/* Solo sonido: la grabación de la persona no tiene subtítulos. */}
            {escucha && <audio ref={audio} src={escucha} preload="metadata" className="hidden" />}
            <div className="flex items-center gap-2">
              <button type="button" className={iconoBoton} aria-label="Escuchar" title="Escuchar la nota de voz" onClick={escuchar} disabled={deshabilitado}>
                <Play aria-hidden className="size-5 fill-current" />
              </button>
              <button type="button" className={iconoBoton} aria-label="Grabar de nuevo" title="Grabar de nuevo" onClick={() => void grabar()} disabled={deshabilitado}>
                <Mic aria-hidden className="size-5" />
              </button>
              <button type="button" className={iconoBoton} aria-label="Borrar la nota de voz" title="Borrar la nota de voz" onClick={descartar} disabled={deshabilitado}>
                <Trash2 aria-hidden className="size-5" />
              </button>
            </div>
          </div>
        )}
        {!grabando && (
          <div className={!nota && junto ? 'grid grid-cols-2 gap-2.5' : 'grid gap-2.5'}>
            {!nota && (
              <button type="button" className="rl-btn rl-btn--secondary min-h-12" onClick={() => void grabar()} disabled={deshabilitado || pidiendo}>
                <Mic aria-hidden />
                Hablarlo
              </button>
            )}
            {junto}
          </div>
        )}
        {aviso && !grabando && <p role="status" className="rounded-md bg-turn-bg p-3 text-turn-fg">{aviso}</p>}
        {error && <p role="alert" className="rounded-md bg-error-bg p-3 text-error-fg">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {grabando ? (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-error-fg/45 bg-error-bg p-3">
          <span aria-hidden className="size-3 shrink-0 animate-pulse rounded-full bg-error-fg" />
          <p role="timer" className="flex-1 text-lg font-bold tabular-nums text-error-fg">Grabando… {duracionTexto(segundos)}</p>
          <button
            type="button"
            className="boton-icono border-rec bg-rec text-on-primary hover:not-disabled:bg-rec"
            aria-label="Detener"
            title="Detener la grabación"
            onClick={detener}
          >
            <Square aria-hidden className="size-5 fill-current" />
          </button>
        </div>
      ) : nota ? (
        <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-primary bg-primary-soft p-3">
          <p className="flex items-center gap-2 text-lg font-bold text-primary">
            <Check aria-hidden className="size-5 shrink-0" strokeWidth={3} />
            Nota de voz lista ({duracionTexto(nota.segundos)})
          </p>
          {/* Solo sonido: la grabación de la persona no tiene subtítulos. */}
          {escucha && <audio ref={audio} src={escucha} preload="metadata" className="hidden" />}
          <div className="flex items-center gap-3">
            <button type="button" className="boton-icono" aria-label="Escuchar" title="Escuchar la nota de voz" onClick={escuchar} disabled={deshabilitado}>
              <Play aria-hidden className="size-6 fill-current" />
            </button>
            <button type="button" className="boton-icono" aria-label="Grabar de nuevo" title="Grabar de nuevo" onClick={() => void grabar()} disabled={deshabilitado}>
              <Mic aria-hidden className="size-6" />
            </button>
            <button
              type="button"
              className="boton-icono ml-auto border-line text-muted"
              aria-label="Borrar la nota de voz"
              title="Borrar la nota de voz"
              onClick={descartar}
              disabled={deshabilitado}
            >
              <Trash2 aria-hidden className="size-6" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="boton-icono size-14 self-start"
          aria-label="Prefiero contarlo con una nota de voz"
          title="Grabar una nota de voz"
          onClick={() => void grabar()}
          disabled={deshabilitado || pidiendo}
        >
          <Mic aria-hidden className="size-7" />
        </button>
      )}

      {aviso && !grabando && <p role="status" className="rl-aviso rl-aviso--turn">{aviso}</p>}
      {error && <p role="alert" className="rl-aviso rl-aviso--error">{error}</p>}
    </div>
  );
}
