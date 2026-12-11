import { MapPin } from 'lucide-react';
import type { CanalCancelacion } from '@/contracts';
import { TituloBloque } from '../TituloBloque';
import { dominioDe } from '../textos';

type Props = { canal: CanalCancelacion; servicio: string };

/** Dónde se cancela y los pasos. Dice de dónde salió cada cosa y, si no se confirmó, lo dice. */
export function DondeSeCancela({ canal, servicio }: Props) {
  const encontrado = canal.tipo === 'pagina' && canal.urlCancelacion !== null;
  return (
    <section className="bloque flex flex-col gap-3 break-words" aria-labelledby="titulo-donde">
      <TituloBloque id="titulo-donde" icono={MapPin}>Dónde se cancela</TituloBloque>

      {encontrado && canal.urlCancelacion ? (
        <>
          <p><span className="font-semibold">Página:</span> {dominioDe(canal.urlCancelacion)}</p>
          {canal.demostracion && (
            <p className="rounded-xl bg-acento-suave p-3">
              <span aria-hidden>🧪 </span>
              <span className="font-semibold">Servicio de demostración: esta página de ayuda la publicamos nosotros.</span>
            </p>
          )}
          {canal.origen === 'pagina' && canal.fuenteUrl && (
            <p>
              <span className="font-semibold">Lo confirmamos en:</span>{' '}
              <a href={canal.fuenteUrl} target="_blank" rel="noopener noreferrer" className="enlace min-h-0 break-all">
                {canal.fuenteTitulo ?? dominioDe(canal.fuenteUrl)}
              </a>
            </p>
          )}
          {canal.origen === 'directorio' && <p className="font-semibold">De nuestro directorio.</p>}
        </>
      ) : (
        <>
          <p className="font-semibold">No encontramos la página para cancelar {servicio}.</p>
          <p>Búscala en tu cuenta, en “Membresía” o “Suscripción”. Te dejamos la solicitud lista para pegarla en su soporte.</p>
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <h3 className="font-bold">Pasos</h3>
        {!canal.pasosVerificados && <p className="text-tinta-suave">Pasos generales: no pudimos confirmar los de {servicio}.</p>}
        <ol className="flex list-decimal flex-col gap-1.5 pl-5">
          {canal.pasos.map(paso => <li key={paso}>{paso}</li>)}
        </ol>
      </div>

      {canal.descartados.length > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-acento-fuerte">Lo que descartamos</summary>
          <ul className="flex flex-col gap-1.5 pb-1">
            {canal.descartados.map(d => (
              <li key={d.valor}>
                <span className="block break-all text-tinta-suave">{d.valor}</span>
                {d.motivo}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
