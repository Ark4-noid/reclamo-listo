import { destinatarioDe, type CanalReclamo } from '@/contracts';
import { dominioDe } from './textos';

/** `tipo`: el tipo de caso; solo cambia a quién nombran los textos («la aerolínea» en un vuelo). */
type Props = { canal: CanalReclamo; tienda: string; tipo?: string };

function Fuente({ canal }: { canal: CanalReclamo }) {
  if (!canal.fuenteUrl) return null;
  const enlace = (
    <a href={canal.fuenteUrl} target="_blank" rel="noopener noreferrer" className="enlace inline-flex min-h-11 items-center break-all">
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

/** Contenido de «A dónde va». El título lo pone la pantalla; la nota del buzón de prueba, también. */
export function BloqueCanal({ canal, tienda, tipo = 'boleta' }: Props) {
  const destinatario = destinatarioDe(tipo);
  return (
    <>
      {canal.tipo === 'correo' && (
        <p className="break-words">
          <span className="font-semibold">Canal de {destinatario}:</span> {canal.correo}
          {canal.nombreCanal && <span className="block text-tinta-suave">{canal.nombreCanal}</span>}
        </p>
      )}

      {canal.tipo === 'formulario' && canal.urlFormulario && (
        <>
          <p className="break-words">
            <span className="font-semibold">{tienda} recibe reclamos por formulario:</span>{' '}
            <a href={canal.urlFormulario} target="_blank" rel="noopener noreferrer" className="enlace inline-flex min-h-11 items-center break-all">
              {dominioDe(canal.urlFormulario)}
            </a>
          </p>
          <p>Te dejamos la carta lista para que la entregues en {destinatario} o la pegues en su formulario de contacto.</p>
        </>
      )}

      {canal.tipo === 'no_encontrado' && (
        <>
          <p className="font-semibold">No encontramos un canal oficial de {tienda}.</p>
          <p>Te dejamos la carta lista para que la entregues en {destinatario} o la pegues en su formulario de contacto.</p>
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
    </>
  );
}
