import { Send } from 'lucide-react';
import type { CanalReclamo } from '@/contracts';
import { TituloBloque } from './TituloBloque';
import { dominioDe } from './textos';

type Props = { canal: CanalReclamo; tienda: string };

function Fuente({ canal }: { canal: CanalReclamo }) {
  if (!canal.fuenteUrl) return null;
  const enlace = (
    <a href={canal.fuenteUrl} target="_blank" rel="noopener noreferrer" className="enlace min-h-0 break-all">
      {dominioDe(canal.fuenteUrl)}
    </a>
  );
  if (canal.origen === 'busqueda') {
    return <p><span className="font-semibold">Lo encontramos en:</span> {enlace}</p>;
  }
  if (canal.origen === 'directorio') {
    return <p><span className="font-semibold">De nuestro directorio, revisado por nosotros en:</span> {enlace}</p>;
  }
  return null;
}

export function BloqueCanal({ canal, tienda }: Props) {
  return (
    <section className="bloque flex flex-col gap-3" aria-labelledby="titulo-canal">
      <TituloBloque id="titulo-canal" icono={Send}>A dónde va</TituloBloque>

      {canal.tipo === 'correo' && (
        <p className="break-words">
          <span className="font-semibold">Canal de la tienda:</span> {canal.correo}
          {canal.nombreCanal && <span className="block text-tinta-suave">{canal.nombreCanal}</span>}
        </p>
      )}

      {canal.tipo === 'formulario' && canal.urlFormulario && (
        <>
          <p className="break-words">
            <span className="font-semibold">{tienda} recibe reclamos por formulario:</span>{' '}
            <a href={canal.urlFormulario} target="_blank" rel="noopener noreferrer" className="enlace min-h-0 break-all">
              {dominioDe(canal.urlFormulario)}
            </a>
          </p>
          <p>Te dejamos la carta lista para que la entregues en la tienda o la pegues en su formulario de contacto.</p>
        </>
      )}

      {canal.tipo === 'no_encontrado' && (
        <>
          <p className="font-semibold">No encontramos un canal oficial de {tienda}.</p>
          <p>Te dejamos la carta lista para que la entregues en la tienda o la pegues en su formulario de contacto.</p>
        </>
      )}

      <Fuente canal={canal} />

      {canal.descartados.length > 0 && (
        <details className="rounded-xl border border-borde bg-fondo">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 font-semibold text-acento-fuerte">Lo que descartamos</summary>
          <ul className="flex flex-col gap-2 px-3 pb-3">
            {canal.descartados.map(d => (
              <li key={d.valor} className="break-words">
                <span className="font-medium">{d.valor}</span>
                <span className="block text-tinta-suave">{d.motivo}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="rounded-xl bg-acento-suave p-3">
        <span aria-hidden>🧪 </span>
        <span className="font-semibold">Modo demostración:</span> el correo se envía a un buzón de prueba, no a la tienda.
      </p>
    </section>
  );
}
