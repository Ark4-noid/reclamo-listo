'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import type { Pais } from '@/contracts';
import { SIN_FOTO, crearCambioDeFoto } from './cambioDeFoto';
import { TEXTO_ERROR_FOTO, reducirFoto } from './reducirFoto';
import { comprobante } from './textos';

type Props = {
  pais: Pais;
  /** Recibe la foto lista, o null en cuanto se elige otra: la anterior ya no se puede enviar. */
  onCambio: (foto: File | null) => void;
  deshabilitado?: boolean;
};

export function SelectorFoto({ pais, onCambio, deshabilitado = false }: Props) {
  const entrada = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState(SIN_FOTO);
  const avisar = useRef(onCambio);
  const [cambio] = useState(() => crearCambioDeFoto(reducirFoto, nuevo => {
    setEstado(nuevo);
    avisar.current(nuevo.foto);
  }));
  const [miniatura, setMiniatura] = useState<string | null>(null);
  const doc = comprobante(pais);
  const { foto, preparando } = estado;
  const error = estado.motivo ? TEXTO_ERROR_FOTO[estado.motivo].replace('ticket', doc) : null;

  useEffect(() => {
    avisar.current = onCambio;
  }, [onCambio]);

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
    await cambio.elegir(archivo);
    if (entrada.current) entrada.current.value = ''; // permite elegir el mismo archivo otra vez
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
          <button type="button" className="boton-icono" aria-label="Cambiar foto" title="Cambiar foto" onClick={abrir} disabled={deshabilitado}>
            <Camera aria-hidden className="size-6" />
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
