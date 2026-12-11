// Agregado durable de «Tus plazos» (R8 de docs/spec/v2/10-cambios-de-revision.md): lo que se
// guarda para mostrar y avisar, sin foto, relato ni carta. El esquema y el repositorio son del
// integrador (`AgregadoPlazos` en @/contracts; `guardarPlazos` y compañía en `RepositorioCasos`).
// Aquí solo se arma el agregado a partir de un caso y se leen sus marcas.
import type { AgregadoPlazos, Caso, Efecto, Plazo } from '@/contracts';
import { venceAgregadoPlazos } from './repositorio';

export type { AgregadoPlazos } from '@/contracts';

/** Máximo de cambios de destinatario de los avisos por caso (R3). */
export const MAX_CAMBIOS_CORREO = 3;
/** Marca en `avisos` del momento en que la persona dejó su correo: el reloj de la demostración. */
export const MARCA_CORREO = 'correo';

/** ¿Hay algo que guardar? El repositorio exige al menos un plazo con fecha. */
export function tienePlazosConFecha(plazos: readonly Plazo[]): boolean {
  return plazos.some(p => p.vence !== null);
}

/** El agregado de un caso, conservando correo, cambios y avisos de una versión anterior. */
export function agregadoDesdeCaso(caso: Caso, plazos: Plazo[], ahora: Date, previo: AgregadoPlazos | null): AgregadoPlazos {
  const b = caso.boleta;
  const fechaCompra = b?.fechaCompra ?? caso.hechos?.fechaCompra ?? caso.relato?.fechaCompraDicha;
  if (!fechaCompra) throw new Error('agregadoDesdeCaso: falta la fecha de compra');
  return {
    id: caso.id,
    pais: caso.pais ?? b?.paisDetectado ?? 'MX',
    tienda: (caso.hechos?.tienda ?? b?.tienda ?? null)?.slice(0, 80) ?? null,
    producto: (caso.hechos?.producto ?? b?.items[0]?.descripcion ?? caso.relato?.producto ?? null)?.slice(0, 120) ?? null,
    monto: caso.hechos?.precio ?? b?.total ?? null,
    moneda: caso.hechos?.moneda ?? b?.moneda ?? null,
    fechaCompra,
    fechaEntrega: caso.respuestas.fechaEntrega ?? b?.fechaEntrega ?? null,
    plazos,
    correo: previo?.correo ?? null,
    cambiosCorreo: previo?.cambiosCorreo ?? 0,
    avisos: previo?.avisos ?? {},
    venceEn: venceAgregadoPlazos(plazos),
    actualizadoEn: ahora.toISOString(),
  };
}

/** Efecto que marca cuándo se dejó el correo. No es un envío: no tiene id de proveedor. */
export function marcaCorreo(id: string, cambio: number, ahora: Date): Efecto {
  return { estado: 'hecho', clave: `correo:${id}:${cambio}`, idProveedor: null, en: ahora.toISOString() };
}

/** Desde cuándo se programan los avisos: el momento en que la persona dejó su correo. */
export function desdeAvisos(a: AgregadoPlazos): Date {
  const en = a.avisos[MARCA_CORREO]?.en;
  return new Date(en ?? a.actualizadoEn);
}
