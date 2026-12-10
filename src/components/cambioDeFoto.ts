import { ErrorFoto, type MotivoFoto } from './reducirFoto';

export type EstadoFoto = {
  /** La foto lista para enviar. Es null mientras se prepara otra y cuando la preparación falla. */
  foto: File | null;
  preparando: boolean;
  motivo: MotivoFoto | null;
};

export const SIN_FOTO: EstadoFoto = { foto: null, preparando: false, motivo: null };

export type CambioDeFoto = {
  estado(): EstadoFoto;
  elegir(archivo: File): Promise<void>;
};

/**
 * Lleva el cambio de foto. Al elegir un archivo, la foto anterior deja de valer en ese mismo
 * momento: así no se puede enviar el ticket viejo mientras se prepara el nuevo, ni si falla.
 */
export function crearCambioDeFoto(
  reducir: (archivo: File) => Promise<File>,
  alCambiar: (estado: EstadoFoto) => void,
): CambioDeFoto {
  let estado = SIN_FOTO;
  let turno = 0;

  const publicar = (nuevo: EstadoFoto) => {
    estado = nuevo;
    alCambiar(nuevo);
  };

  return {
    estado: () => estado,
    async elegir(archivo) {
      const mio = ++turno;
      publicar({ foto: null, preparando: true, motivo: null });
      try {
        const foto = await reducir(archivo);
        // Si mientras tanto se eligió otra, esta ya no cuenta.
        if (mio === turno) publicar({ foto, preparando: false, motivo: null });
      } catch (e) {
        if (mio !== turno) return;
        publicar({ foto: null, preparando: false, motivo: e instanceof ErrorFoto ? e.motivo : 'no_es_imagen' });
      }
    },
  };
}
