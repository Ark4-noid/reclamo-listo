'use client';

import { useEffect, useRef, useState } from 'react';
import { ImageUp, RefreshCw } from 'lucide-react';
import { clasesBoton } from '../ui/clasesBoton';
import { SIN_FOTO, crearCambioDeFoto } from '../cambioDeFoto';
import { reducirFoto, type MotivoFoto } from '../reducirFoto';

type Props = {
  /** Recibe la captura lista, o null en cuanto se elige otra: la anterior ya no se puede enviar. */
  onCambio: (captura: File | null) => void;
  deshabilitado?: boolean;
};

const TEXTO_ERROR: Readonly<Record<MotivoFoto, string>> = {
  no_es_imagen: 'Eso no parece una imagen. Elige la captura del correo.',
  muy_pesada: 'La captura pesa demasiado. Prueba con otra.',
};

export function SelectorCaptura({ onCambio, deshabilitado = false }: Props) {
  const entrada = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState(SIN_FOTO);
  const avisar = useRef(onCambio);
  const [cambio] = useState(() => crearCambioDeFoto(reducirFoto, nuevo => {
    setEstado(nuevo);
    avisar.current(nuevo.foto);
  }));
  const [miniatura, setMiniatura] = useState<string | null>(null);
  const { foto, preparando } = estado;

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
        <div className="flex items-center gap-3 rounded-md border border-line bg-surface-2 p-3">
          {/* Vista previa local de la captura elegida: no pasa por el optimizador de imágenes. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={miniatura} alt="Captura del correo de bienvenida" className="size-20 shrink-0 rounded-sm border border-line object-cover" />
          <button type="button" className={clasesBoton({ variante: 'secundario' })} onClick={abrir} disabled={deshabilitado}>
            <RefreshCw aria-hidden /> Cambiar
          </button>
        </div>
      ) : (
        <button type="button" className={clasesBoton({ variante: 'secundario', bloque: true })} onClick={abrir} disabled={deshabilitado || preparando}>
          {preparando ? 'Preparando la captura…' : <><ImageUp aria-hidden /> Subir captura</>}
        </button>
      )}

      {estado.motivo && <p role="alert" className="rl-aviso rl-aviso--error">{TEXTO_ERROR[estado.motivo]}</p>}

      <p className="text-[15px] text-muted">
        Guardamos la captura 45 días. Si muestra datos de tu tarjeta, tápalos. No pedimos contraseñas.
      </p>
    </div>
  );
}
