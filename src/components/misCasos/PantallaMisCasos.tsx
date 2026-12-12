'use client';

import { Plus } from 'lucide-react';
import type { CasoGuardado } from '@/contracts';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { quitarCaso } from './casosGuardados';
import { llaveCaso, ordenarCasos, teToca } from './estadoCaso';
import { COLUMNAS, FilaCaso } from './FilaCaso';
import { FormularioMisEnlaces } from './FormularioMisEnlaces';
import { QuitarDeEsteDispositivo } from './QuitarDeEsteDispositivo';
import { useAlmacenDisponible, useCasosGuardados } from './useCasosGuardados';
import { useEstadosCasos } from './useEstadosCasos';

type Props = {
  /** «Envíame mis enlaces» existe solo con CORREO_PEPPER (10 R9). */
  enlacesActivos: boolean;
};

const quitar = (c: CasoGuardado) => quitarCaso(c.tipo, c.id);

/** Pantalla 9 del boceto: la lista de este navegador a la izquierda y «Envíame mis enlaces» a la derecha. */
export function PantallaMisCasos({ enlacesActivos }: Props) {
  const casos = useCasosGuardados();
  const disponible = useAlmacenDisponible();
  const estados = useEstadosCasos(casos);
  const ordenados = casos ? ordenarCasos(casos, estados) : null;
  const necesitan = ordenados ? ordenados.filter(c => teToca(estados.get(llaveCaso(c)))).length : 0;

  return (
    <main className="mx-auto grid w-full max-w-[1120px] gap-6 px-4 pt-6 pb-10 md:px-6 lg:gap-8 lg:px-8 lg:pt-8">
      <header className="grid max-w-[68ch] gap-2">
        <h1 className="text-3xl font-bold text-balance lg:text-4xl">Mis casos</h1>
        <p className="text-lg text-muted">Guardados en este dispositivo. No necesitas cuenta.</p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
        <section aria-label="Casos guardados en este dispositivo" className="grid gap-3" aria-busy={ordenados === null}>
          {disponible === false && (
            <Tarjeta turno>
              <p className="font-bold">
                Este navegador no guarda la lista.{enlacesActivos ? ' Usa «Envíame mis enlaces».' : ''}
              </p>
            </Tarjeta>
          )}

          {ordenados && ordenados.length === 0 && disponible !== false && (
            <Tarjeta className="grid justify-items-start gap-3">
              <h2 className="text-xl font-bold">Todavía no tienes casos en este dispositivo.</h2>
              <EnlaceBoton href="/" variante={enlacesActivos ? 'secundario' : 'primario'}>
                <Plus aria-hidden className="size-[18px]" />
                Nuevo caso
              </EnlaceBoton>
              {enlacesActivos && <p className="rl-help">¿Los hiciste en otro teléfono? Pide tus enlaces con tu correo.</p>}
            </Tarjeta>
          )}

          {ordenados && ordenados.length > 0 && (
            <>
              {/* Resumen (dirección v2 §6, fila 8). Sin monto: el resumen público de cada caso no lo trae. */}
              <p className="text-[17px] text-muted tabular-nums">
                <b className="text-text">{ordenados.length} {ordenados.length === 1 ? 'caso' : 'casos'}</b>
                {necesitan > 0 && (
                  <> · <b className="text-text">{necesitan}</b> {necesitan === 1 ? 'necesita' : 'necesitan'} algo de ti</>
                )}
              </p>
              <div aria-hidden className={`hidden px-3.5 text-[13px] font-bold tracking-[0.06em] text-muted uppercase lg:grid ${COLUMNAS}`}>
                <span>Caso</span>
                <span>Estado</span>
                <span>Qué sigue</span>
                <span />
              </div>
              <ul className="grid gap-2.5" aria-label={`${ordenados.length} ${ordenados.length === 1 ? 'caso' : 'casos'}`}>
                {ordenados.map(c => (
                  <FilaCaso key={llaveCaso(c)} caso={c} estado={estados.get(llaveCaso(c))} onQuitar={quitar} />
                ))}
              </ul>
              <QuitarDeEsteDispositivo />
            </>
          )}
        </section>

        <Tarjeta como="section" aria-label="Recuperar y empezar casos" className="grid gap-4 lg:sticky lg:top-6">
          {enlacesActivos && <FormularioMisEnlaces />}
          <EnlaceBoton href="/" variante={enlacesActivos ? 'secundario' : 'primario'} bloque>
            <Plus aria-hidden className="size-[18px]" />
            Nuevo caso
          </EnlaceBoton>
        </Tarjeta>
      </div>
    </main>
  );
}
