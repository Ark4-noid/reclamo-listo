// Cómo se relee cada tipo del índice para el correo de enlaces (10 R4: «se relee cada registro»).
import type { Caso, RepositorioCasos, RepositorioSuscripciones, Suscripcion, TipoCaso } from '@/contracts';
import { resumenDeCaso } from '../resumen';
import { textoEstadoSuscripcion } from '../resumenSuscripcion';
import type { LectorRegistro, RegistroIndexado } from './solicitar';

const TIPO_TEXTO: Record<TipoCaso, string> = {
  defecto: 'Reclamo', retracto: 'Reclamo', plazos: 'Plazos', vuelo: 'Vuelo', cobro: 'Cobro',
};

const sinBarra = (url: string) => url.replace(/\/+$/, '');

export function registroDeCaso(caso: Caso, urlBase: string): RegistroIndexado {
  const resumen = resumenDeCaso(caso, urlBase);
  return {
    correo: caso.persona?.correo ?? null,
    titulo: caso.hechos?.tienda ?? 'Tu reclamo',
    tipoTexto: TIPO_TEXTO[caso.tipo] ?? 'Reclamo',
    estadoTexto: resumen.estadoTexto,
    url: resumen.url,
    creadoEn: caso.creadoEn,
  };
}

export function registroDeSuscripcion(s: Suscripcion, urlBase: string): RegistroIndexado {
  return {
    correo: s.persona?.correo ?? null,
    titulo: s.datos?.servicio ?? s.lectura?.servicio ?? 'Tu suscripción',
    tipoTexto: 'Suscripción',
    estadoTexto: textoEstadoSuscripcion(s),
    url: `${sinBarra(urlBase)}/suscripcion/${s.id}`,
    creadoEn: s.creadoEn,
  };
}

export function lectorCasos(casos: Pick<RepositorioCasos, 'leer'>, urlBase: string): LectorRegistro {
  return async (id) => {
    const caso = await casos.leer(id);
    return caso ? registroDeCaso(caso, urlBase) : null;
  };
}

export function lectorSuscripciones(suscripciones: Pick<RepositorioSuscripciones, 'leer'>, urlBase: string): LectorRegistro {
  return async (id) => {
    const s = await suscripciones.leer(id);
    return s ? registroDeSuscripcion(s, urlBase) : null;
  };
}

/** Lo que el correo usa del agregado de plazos (R8). Forma estructural de `AgregadoPlazos` de C0b. */
export type PlazosParaEnlace = { id: string; tienda: string | null; correo: string | null; actualizadoEn: string };

/**
 * Lector del agregado `plazos:{id}`. Su enlace es la vista de plazos `/plazos/{id}` (la construye C7), no
 * `/caso/{id}`. El agregado no guarda su fecha de creación: para elegir los más recientes se usa `actualizadoEn`.
 * Se conecta en `dependenciasMisEnlaces()` cuando `RepositorioCasos.leerPlazos` esté en main.
 */
export function lectorPlazos(leerPlazos: (id: string) => Promise<PlazosParaEnlace | null>, urlBase: string): LectorRegistro {
  return async (id) => {
    const a = await leerPlazos(id);
    if (!a) return null;
    return {
      correo: a.correo,
      titulo: a.tienda ?? 'Tus plazos',
      tipoTexto: 'Plazos',
      estadoTexto: 'Plazos guardados',
      url: `${sinBarra(urlBase)}/plazos/${a.id}`,
      creadoEn: a.actualizadoEn,
    };
  };
}
