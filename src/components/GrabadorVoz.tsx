'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Mic, Play, Square, Trash2 } from 'lucide-react';
import {
  BITS_POR_SEGUNDO, MAXIMO_ALCANZADO, MAXIMO_SEGUNDOS, SIN_MICROFONO,
  armarNota, duracionTexto, elegirMime, type NotaDeVoz,
} from './grabacion';
import { pedirMicrofono } from './pedirMicrofono';

type Props = {
  nota: NotaDeVoz | null;
  onCambio: (nota: NotaDeVoz | null) => void;
  deshabilitado?: boolean;
};

type Grabacion = { grabadora: MediaRecorder; microfono: MediaStream; inicio: number; partes: Blob[] };

function mimeDelNavegador(): string | null {
  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null;
  return elegirMime(mime => MediaRecorder.isTypeSupported(mime));
}

export function GrabadorVoz({ nota, onCambio, deshabilitado = false }: Props) {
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

  if (!mime) return null;

  return (
    <div className="flex flex-col gap-2.5">
      {grabando ? (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-rojo-borde bg-rojo-suave p-3">
          <span aria-hidden className="size-3 shrink-0 animate-pulse rounded-full bg-rojo" />
          <p role="timer" className="flex-1 text-lg font-bold tabular-nums text-rojo">Grabando… {duracionTexto(segundos)}</p>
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
        <div className="flex flex-col gap-2.5 rounded-2xl border-2 border-acento bg-acento-suave p-3">
          <p className="flex items-center gap-2 text-lg font-bold text-acento-fuerte">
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
              className="boton-icono ml-auto border-borde text-tinta-suave"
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

      {aviso && !grabando && <p role="status" className="aviso-ambar">{aviso}</p>}
      {error && <p role="alert" className="aviso-rojo">{error}</p>}
    </div>
  );
}
