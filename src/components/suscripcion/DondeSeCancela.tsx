import { useId } from 'react';
import type { CanalCancelacion } from '@/contracts';
import { Kicker } from '../caso/Kicker';
import { Personaje } from '../marca/Personaje';
import { dominioDe } from '../textos';
import { Tarjeta } from '../ui/Tarjeta';
import { NotaDemo } from './NotaDemo';
import { Plegable } from './Plegable';

type Props = {
  canal: CanalCancelacion;
  servicio: string;
  /** Dentro de un bloque plegado: sin tarjeta propia. */
  sinMarco?: boolean;
  /** El bloque plegado ya se titula «Dónde se cancela»: no se repite. */
  sinTitulo?: boolean;
};

/** Dónde se cancela y los pasos. Dice de dónde salió cada cosa y, si no se confirmó, lo dice. */
export function DondeSeCancela({ canal, servicio, sinMarco = false, sinTitulo = false }: Props) {
  const titulo = useId();
  const encontrado = canal.tipo === 'pagina' && canal.urlCancelacion !== null;
  const contenido = (
    <>
      {!sinTitulo && (
        <div className="flex items-center gap-2.5">
          <Personaje agente="detective" tam={32} />
          <Kicker id={titulo}>Dónde se cancela</Kicker>
        </div>
      )}

      {encontrado && canal.urlCancelacion ? (
        <>
          <p><span className="font-bold">Página:</span> {dominioDe(canal.urlCancelacion)}</p>
          {canal.demostracion && (
            <NotaDemo><b className="text-text">Servicio de demostración: esta página de ayuda la publicamos nosotros.</b></NotaDemo>
          )}
          {canal.origen === 'pagina' && canal.fuenteUrl && (
            <p>
              <span className="font-bold">Lo confirmamos en:</span>{' '}
              <a href={canal.fuenteUrl} target="_blank" rel="noopener noreferrer" className="rl-enlace break-all">
                {canal.fuenteTitulo ?? dominioDe(canal.fuenteUrl)}
              </a>
            </p>
          )}
          {canal.origen === 'directorio' && <p className="font-bold">De nuestro directorio.</p>}
        </>
      ) : (
        <>
          <p className="font-bold">No encontramos la página para cancelar {servicio}.</p>
          <p>Búscala en tu cuenta, en “Membresía” o “Suscripción”. Te dejamos la solicitud lista para pegarla en su soporte.</p>
        </>
      )}

      <div className="grid gap-1.5">
        <h3 className="font-sans font-bold">Pasos</h3>
        {!canal.pasosVerificados && <p className="text-muted">Pasos generales: no pudimos confirmar los de {servicio}.</p>}
        <ol className="grid list-decimal gap-1.5 pl-5">
          {canal.pasos.map(paso => <li key={paso}>{paso}</li>)}
        </ol>
      </div>

      {canal.descartados.length > 0 && (
        <Plegable titulo="Lo que descartamos">
          <ul className="grid gap-1.5">
            {canal.descartados.map(d => (
              <li key={d.valor}>
                <span className="block break-all text-muted">{d.valor}</span>
                {d.motivo}
              </li>
            ))}
          </ul>
        </Plegable>
      )}
    </>
  );

  if (sinMarco) {
    return <section className="grid gap-3 break-words" aria-labelledby={sinTitulo ? undefined : titulo}>{contenido}</section>;
  }
  return <Tarjeta como="section" className="grid gap-3 break-words" aria-labelledby={titulo}>{contenido}</Tarjeta>;
}
