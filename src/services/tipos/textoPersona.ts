import { z } from 'zod';
import { ErrorReclamo, NuevoCaso, TipoCaso, type Caso } from '@/contracts';
import { obtenerModuloTipo } from './index';

/** Never propagate a hook's error: it may include the original personal text. */
export function sanearTextoDelTipo(tipo: TipoCaso, texto: string | null): string | null {
  if (texto === null) return null;
  try {
    const sanear = obtenerModuloTipo(tipo).sanearTextoPersona;
    if (!sanear) return texto;
    const limpio = sanear(texto);
    if (typeof limpio !== 'string' || limpio.length > 4000) throw new Error();
    return limpio;
  } catch { throw new ErrorReclamo('DATOS_INVALIDOS'); }
}

// A typed entry plan is already sanitized; preserve all creation refinements while allowing
// its text to be shorter than the raw-input minimum (e.g. a redacted card-only narrative).
const NuevoCasoSaneado = NuevoCaso.safeExtend({ relatoEscrito: z.string().max(4000).nullable() });
export function datosDeCasoSaneados(datos: NuevoCaso) {
  const tipo = TipoCaso.parse(datos.tipo ?? 'defecto');
  const esquema = obtenerModuloTipo(tipo).sanearTextoPersona ? NuevoCasoSaneado : NuevoCaso;
  const d = esquema.parse(datos);
  return { ...d, relatoEscrito: sanearTextoDelTipo(tipo, d.relatoEscrito) };
}

/** Called inside the same atomic write that assigns a different type. */
export function sanearRelatosDelCaso<T extends Pick<Caso, 'tipo' | 'relatoEscrito' | 'respuestas'>>(caso: T): T {
  if (!obtenerModuloTipo(caso.tipo).sanearTextoPersona) return caso;
  return { ...caso, relatoEscrito: sanearTextoDelTipo(caso.tipo, caso.relatoEscrito), respuestas: {
    ...caso.respuestas,
    ...(caso.respuestas.relato === undefined ? {} : { relato: sanearTextoDelTipo(caso.tipo, caso.respuestas.relato)! }),
  } };
}
