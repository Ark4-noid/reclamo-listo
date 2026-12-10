import { Check, LoaderCircle, TriangleAlert } from 'lucide-react';
import type { Pais } from '@/contracts';
import { IconoHerramienta } from './IconoHerramienta';
import type { EstadoTarjeta, Tarjeta } from './reductorEventos';
import { AGENTES, ESTADO_TARJETA, HERRAMIENTA_NOMBRE, dominioDe, oficioDe } from './textos';

const MARCO: Readonly<Record<EstadoTarjeta, string>> = {
  espera: 'border-borde',
  trabajando: 'border-acento animate-latir',
  listo: 'border-acento',
  problema: 'border-rojo-borde',
};

const ETIQUETA: Readonly<Record<EstadoTarjeta, string>> = {
  espera: 'bg-fondo text-tinta-suave',
  trabajando: 'bg-acento-suave text-acento-fuerte',
  listo: 'bg-acento text-white',
  problema: 'bg-rojo-suave text-rojo',
};

type Props = { tarjeta: Tarjeta; pais: Pais };

export function TarjetaAgente({ tarjeta, pais }: Props) {
  const agente = AGENTES[tarjeta.agente];
  const { estado } = tarjeta;
  // Un aviso sin estado de problema es un respaldo: la tarjeta queda en ámbar y el flujo sigue.
  const respaldo = tarjeta.aviso !== null && estado !== 'problema';

  return (
    <article className={`flex flex-col gap-3 rounded-2xl border-2 bg-papel p-3.5 ${respaldo ? 'border-ambar-borde' : MARCO[estado]}`}>
      <header className="flex items-start gap-3">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-fondo text-2xl">{agente.icono}</span>
        <div className="min-w-0 flex-1">
          <h4 className="text-lg font-semibold leading-tight">{agente.nombre}</h4>
          <p className="text-tinta-suave">{oficioDe(tarjeta.agente, pais)}</p>
        </div>
      </header>

      <p className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-sm font-semibold ${ETIQUETA[estado]}`}>
        {estado === 'trabajando' && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
        {estado === 'listo' && <Check aria-hidden className="size-4" strokeWidth={3} />}
        {estado === 'problema' && <TriangleAlert aria-hidden className="size-4" />}
        {ESTADO_TARJETA[estado]}
      </p>

      {estado === 'trabajando' && tarjeta.actividad && tarjeta.pasos.length === 0 && (
        <p className="animate-aparecer">{tarjeta.actividad}</p>
      )}

      {tarjeta.pasos.length > 0 && (
        <ol className="flex flex-col gap-2.5">
          {tarjeta.pasos.map(paso => (
            <li key={paso.seq} className="flex animate-aparecer items-start gap-2.5">
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-acento-suave text-acento-fuerte">
                {paso.herramienta
                  ? <IconoHerramienta herramienta={paso.herramienta} />
                  : <span aria-hidden className="size-1.5 rounded-full bg-acento" />}
              </span>
              <div className="min-w-0 flex-1">
                {paso.herramienta && (
                  <p className="text-[13px] font-semibold uppercase tracking-wide text-acento-fuerte">{HERRAMIENTA_NOMBRE[paso.herramienta]}</p>
                )}
                <p className="break-words">{paso.texto}</p>
                {paso.enlace && (
                  <a href={paso.enlace} target="_blank" rel="noopener noreferrer" className="enlace min-h-0 break-all py-1 text-[15px]">
                    {dominioDe(paso.enlace)}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {tarjeta.aviso && (
        <p className={`animate-aparecer ${estado === 'problema' ? 'aviso-rojo' : 'aviso-ambar'}`}>{tarjeta.aviso}</p>
      )}

      {tarjeta.resultado && (
        <div className="animate-aparecer rounded-xl bg-acento-suave p-3">
          <p className="font-semibold text-acento-fuerte">{tarjeta.resultado.texto}</p>
          {tarjeta.resultado.datos.length > 0 && (
            <dl className="mt-1.5 flex flex-col gap-1">
              {tarjeta.resultado.datos.map(dato => (
                <div key={dato.etiqueta} className="flex flex-wrap gap-x-1.5">
                  <dt className="text-tinta-suave">{dato.etiqueta}:</dt>
                  <dd className="min-w-0 break-words font-medium">{dato.valor}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      )}
    </article>
  );
}
