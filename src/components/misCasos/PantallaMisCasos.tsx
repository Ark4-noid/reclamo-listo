'use client';

import { Plus } from 'lucide-react';
import type { CasoGuardado } from '@/contracts';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { quitarCaso } from './casosGuardados';
import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { distintivos, grupoDe, llaveCaso, ordenarCasos, type GrupoCasos } from './estadoCaso';
import { FilaCaso } from './FilaCaso';
import { FormularioMisEnlaces } from './FormularioMisEnlaces';
import { QuitarDeEsteDispositivo } from './QuitarDeEsteDispositivo';
import { useAlmacenDisponible, useCasosGuardados } from './useCasosGuardados';
import { useEstadosCasos } from './useEstadosCasos';

type Props = {
  /** «Envíame mis enlaces» existe solo con CORREO_PEPPER (10 R9). */
  enlacesActivos: boolean;
};

const quitar = (c: CasoGuardado) => quitarCaso(c.tipo, c.id);

/** Los grupos, en el orden en que se leen. «Te toca a ti» lleva la cuenta: es lo único que espera a la persona. */
const GRUPOS: readonly { id: GrupoCasos; titulo: string }[] = [
  { id: 'te-toca', titulo: 'Te toca a ti' },
  { id: 'en-curso', titulo: 'En curso' },
  { id: 'cerrados', titulo: 'Cerrados' },
];

/**
 * Mis casos (libro de marca 2.0): la lista de este navegador, agrupada por lo que le pide a la persona, y a la
 * derecha «Envíame mis enlaces». Sin cabecera de columnas: cada fila se explica sola.
 */
export function PantallaMisCasos({ enlacesActivos }: Props) {
  const casos = useCasosGuardados();
  const disponible = useAlmacenDisponible();
  const estados = useEstadosCasos(casos);
  const ordenados = casos ? ordenarCasos(casos, estados) : null;
  // Dos casos de la misma tienda se leían idénticos: llevan la fecha en que se guardaron.
  const distintivo = distintivos(casos ?? []);
  const grupos = GRUPOS
    .map(g => ({ ...g, casos: (ordenados ?? []).filter(c => grupoDe(estados.get(llaveCaso(c))) === g.id) }))
    .filter(g => g.casos.length > 0);

  return (
    <main className="mx-auto grid w-full max-w-[1120px] gap-6 px-4 pt-6 pb-10 md:px-6 lg:gap-8 lg:px-8 lg:pt-8">
      <TituloPantalla destacada="casos" bajada="Guardados en este dispositivo. No necesitas cuenta.">Mis casos</TituloPantalla>

      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr] lg:gap-8">
        <section aria-label="Casos guardados en este dispositivo" className="grid gap-5" aria-busy={ordenados === null}>
          {disponible === false && (
            <Tarjeta turno>
              <p className="font-bold">
                Este navegador no guarda la lista.{enlacesActivos ? ' Usa «Envíame mis enlaces».' : ''}
              </p>
            </Tarjeta>
          )}

          {ordenados && ordenados.length === 0 && disponible !== false && (
            <Tarjeta className="grid justify-items-start gap-3">
              <h2 className="text-[22px] leading-tight">Todavía no tienes casos en este dispositivo.</h2>
              <EnlaceBoton href="/" variante={enlacesActivos ? 'secundario' : 'primario'}>
                <Plus aria-hidden className="size-[18px]" />
                Nuevo caso
              </EnlaceBoton>
              {enlacesActivos && <p className="rl-help">¿Los hiciste en otro teléfono? Pide tus enlaces con tu correo.</p>}
            </Tarjeta>
          )}

          {ordenados && ordenados.length > 0 && (
            <>
              {grupos.map(g => (
                <div key={g.id} className="grid gap-2.5">
                  <h2 id={`grupo-${g.id}`} className="text-[22px] leading-tight tabular-nums">
                    {g.titulo}{g.id === 'te-toca' && ` (${g.casos.length})`}
                  </h2>
                  <ul className="grid gap-2.5" aria-labelledby={`grupo-${g.id}`}>
                    {g.casos.map(c => (
                      <FilaCaso key={llaveCaso(c)} caso={c} estado={estados.get(llaveCaso(c))} distintivo={distintivo.get(llaveCaso(c))} onQuitar={quitar} />
                    ))}
                  </ul>
                </div>
              ))}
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
