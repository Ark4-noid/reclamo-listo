import { Check, LoaderCircle, TriangleAlert } from 'lucide-react';
import { IconoHerramienta } from '../IconoHerramienta';
import type { EstadoTarjeta, Tarjeta } from '../reductorEventos';
import { AGENTES, ESTADO_TARJETA, HERRAMIENTA_NOMBRE, dominioDe } from '../textos';
import { OFICIO_SUSCRIPCION, datosDe, rotuloDe, type AgenteSuscripcion } from './etapasSuscripcion';

const MARCO: Readonly<Record<EstadoTarjeta, string>> = {
  espera: 'border-borde',
  trabajando: 'border-acento shadow-[0_6px_20px_rgb(15_118_110/0.14)]',
  listo: 'border-acento/60',
  problema: 'border-rojo-borde',
};

const ETIQUETA: Readonly<Record<EstadoTarjeta, string>> = {
  espera: 'bg-fondo text-tinta-suave',
  trabajando: 'bg-acento-suave text-acento-fuerte',
  listo: 'bg-acento text-on-primary',
  problema: 'bg-rojo-suave text-rojo',
};

type Props = { tarjeta: Tarjeta };

/** Tarjeta de un agente en este trámite: su oficio propio y, si lo trae, el rótulo que dice qué es. */
export function TarjetaSuscripcion({ tarjeta }: Props) {
  const agente = AGENTES[tarjeta.agente];
  const { estado } = tarjeta;
  const trabajando = estado === 'trabajando';
  const respaldo = tarjeta.aviso !== null && estado !== 'problema';
  const rotulo = rotuloDe(tarjeta);
  const datos = datosDe(tarjeta);

  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-papel transition-shadow ${respaldo ? 'border-ambar-borde' : MARCO[estado]}`}>
      <header className={`flex items-center gap-3 px-3.5 py-3 ${trabajando ? 'bg-acento-suave/60' : ''}`}>
        <span
          aria-hidden
          className={`grid size-12 shrink-0 place-items-center rounded-full bg-papel text-2xl ring-2 ${trabajando ? 'animate-latir ring-acento' : estado === 'listo' ? 'ring-acento/50' : 'ring-borde'}`}
        >
          {agente.icono}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <h4 className="text-lg font-bold leading-tight">{agente.nombre}</h4>
            <p className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-semibold ${ETIQUETA[estado]}`}>
              {trabajando && <LoaderCircle aria-hidden className="size-3.5 animate-spin" />}
              {estado === 'listo' && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
              {estado === 'problema' && <TriangleAlert aria-hidden className="size-3.5" />}
              {ESTADO_TARJETA[estado]}
            </p>
          </div>
          <p className="leading-snug text-tinta-suave">{OFICIO_SUSCRIPCION[tarjeta.agente as AgenteSuscripcion]}</p>
        </div>
      </header>

      {(tarjeta.pasos.length > 0 || tarjeta.aviso || tarjeta.resultado || (trabajando && tarjeta.actividad)) && (
        <div className="flex flex-col gap-3 border-t border-borde/70 px-3.5 py-3">
          {trabajando && tarjeta.actividad && tarjeta.pasos.length === 0 && <p className="animate-aparecer">{tarjeta.actividad}</p>}

          {tarjeta.pasos.length > 0 && (
            <ol className="flex flex-col gap-2.5">
              {tarjeta.pasos.map((paso, i) => {
                const enCurso = trabajando && i === tarjeta.pasos.length - 1;
                return (
                  <li key={paso.seq} className="flex animate-aparecer items-start gap-2.5">
                    <span className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${enCurso ? 'bg-acento text-on-primary' : 'bg-acento-suave text-acento-fuerte'}`}>
                      {paso.herramienta
                        ? <IconoHerramienta herramienta={paso.herramienta} />
                        : <span aria-hidden className="size-1.5 rounded-full bg-current" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      {paso.herramienta && (
                        <p className="text-[13px] font-bold uppercase tracking-wide text-acento-fuerte">{HERRAMIENTA_NOMBRE[paso.herramienta]}</p>
                      )}
                      <p className="break-words leading-snug">{paso.texto}</p>
                      {paso.enlace && (
                        <a href={paso.enlace} target="_blank" rel="noopener noreferrer" className="enlace min-h-0 break-all py-1 text-[15px]">
                          {dominioDe(paso.enlace)}
                        </a>
                      )}
                    </div>
                    {enCurso
                      ? <LoaderCircle aria-hidden className="mt-1.5 size-4 shrink-0 animate-spin text-acento" />
                      : <Check aria-hidden className="mt-1.5 size-4 shrink-0 text-acento/70" strokeWidth={3} />}
                  </li>
                );
              })}
            </ol>
          )}

          {tarjeta.aviso && <p className={`animate-aparecer ${estado === 'problema' ? 'aviso-rojo' : 'aviso-ambar'}`}>{tarjeta.aviso}</p>}

          {tarjeta.resultado && (
            <div className="animate-aparecer rounded-xl bg-acento-suave p-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <p className="font-bold text-acento-fuerte">{tarjeta.resultado.texto}</p>
                {rotulo && <p className="rounded-full border border-ambar-borde bg-ambar-suave px-2.5 py-0.5 text-sm font-semibold text-ambar">{rotulo}</p>}
              </div>
              {datos.length > 0 && (
                <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5">
                  {datos.map(dato => (
                    <div key={dato.etiqueta} className="contents">
                      <dt className="text-tinta-suave">{dato.etiqueta}</dt>
                      <dd className="min-w-0 break-words font-semibold">{dato.valor}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
