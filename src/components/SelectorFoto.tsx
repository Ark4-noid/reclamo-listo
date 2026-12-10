'use client';

import { useEffect, useRef, useState } from 'react';
import type { Pais } from '@/contracts';
import { ErrorFoto, TEXTO_ERROR_FOTO, reducirFoto } from './reducirFoto';
import { comprobante } from './textos';

type Props = {
  pais: Pais;
  foto: File | null;
  onCambio: (foto: File | null) => void;
  deshabilitado?: boolean;
};

export function SelectorFoto({ pais, foto, onCambio, deshabilitado = false }: Props) {
  const entrada = useRef<HTMLInputElement>(null);
  const [preparando, setPreparando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [miniatura, setMiniatura] = useState<string | null>(null);
  const doc = comprobante(pais);

  useEffect(() => {
    if (!foto) {
      setMiniatura(null);
      return;
    }
    const url = URL.createObjectURL(foto);
    setMiniatura(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  const elegir = async (archivo: File | undefined) => {
    if (!archivo) return;
    setError(null);
    setPreparando(true);
    try {
      onCambio(await reducirFoto(archivo));
    } catch (e) {
      const motivo = e instanceof ErrorFoto ? e.motivo : 'no_es_imagen';
      setError(TEXTO_ERROR_FOTO[motivo].replace('ticket', doc));
    } finally {
      setPreparando(false);
      if (entrada.current) entrada.current.value = ''; // permite elegir el mismo archivo otra vez
    }
  };

  const abrir = () => entrada.current?.click();

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        disabled={deshabilitado || preparando}
        onChange={e => void elegir(e.target.files?.[0])}
      />

      {foto && miniatura ? (
        <div className="flex items-center gap-3 rounded-2xl border border-borde bg-papel p-3">
          {/* Vista previa local de la foto elegida: no pasa por el optimizador de imágenes. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={miniatura} alt={`Foto de tu ${doc}`} className="size-20 shrink-0 rounded-lg border border-borde object-cover" />
          <button type="button" className="boton-secundario" onClick={abrir} disabled={deshabilitado || preparando}>
            {preparando ? 'Preparando la foto…' : 'Cambiar foto'}
          </button>
        </div>
      ) : (
        <button type="button" className="boton-secundario min-h-14 text-lg" onClick={abrir} disabled={deshabilitado || preparando}>
          {preparando ? 'Preparando la foto…' : <><span aria-hidden>📷</span> Tomar o elegir foto</>}
        </button>
      )}

      {error && <p role="alert" className="aviso-rojo">{error}</p>}

      <p className="text-[15px] text-tinta-suave">
        Guardamos la foto 14 días y la adjuntamos a tu reclamo. Si muestra datos que no quieres compartir, tápalos antes de fotografiar.
      </p>
    </div>
  );
}
