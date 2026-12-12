import { Fragment } from 'react';

/** Texto con los datos entre «[ ]» resaltados con `<mark>` (el ámbar del libro: lo que el equipo comparó). */
export function Resaltado({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/\[([^\]]+)\]/).map((trozo, i) =>
        i % 2 ? <mark key={i}>{trozo}</mark> : <Fragment key={i}>{trozo}</Fragment>,
      )}
    </>
  );
}
