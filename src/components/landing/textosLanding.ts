// Textos de la landing (direccion.md §5 con la addenda §11: concretos, sin tríadas ni lemas).
// Sin cifras propias: solo datos de la ley y del caso de demostración.
import type { ConfigEntrada } from '../entrada/motorEntrada';
import { opcionesTipo, type TipoElegible } from '../entrada/motorEntrada';

// ── S1 · Héroe ────────────────────────────────────────────────────────────────────────────
/** El único rótulo en mono y mayúsculas de toda la página (§11.6). */
export const ROTULO_HEROE = 'Tú lo cuentas, nosotros reclamamos';
export const ENLACE_EQUIPO = 'Mira cómo trabaja tu equipo';
/** Va después de la frase que fija la prueba, en el mismo párrafo. */
export const CONFIANZA_EXTRA = 'Tu nombre y tu correo te los pedimos recién cuando la carta está lista.';

function enLista(cosas: readonly string[]): string {
  return cosas.length > 1 ? `${cosas.slice(0, -1).join(', ')} o ${cosas.at(-1)}` : (cosas[0] ?? '');
}

/** Nombra solo lo que la app atiende hoy, según las banderas. */
export function bajadaHeroe(config: ConfigEntrada): string {
  const fotos = enLista(['del ticket', ...(config.vuelos ? ['del pase de abordar'] : []), ...(config.cobros ? ['del estado de cuenta'] : [])]);
  const monto = config.vuelos || config.cobros ? ', la fecha límite y el monto que pides' : ' y la fecha límite para reclamar';
  return `Tomas una foto ${fotos} y te devolvemos la carta escrita, con el artículo de la ley${monto}. A la empresa le llega solo si tú la apruebas.`;
}

const TRAER: Readonly<Record<TipoElegible, string>> = {
  boleta: 'un ticket o boleta',
  suscripcion: 'el correo de una prueba gratis',
  pase_abordar: 'un pase de abordar',
  estado_cuenta: 'un estado de cuenta',
};

/** «Qué puedes traer», en una línea de texto (§11.4: sin fichas). */
export function queTraer(config: ConfigEntrada): string {
  const cosas = opcionesTipo(config).map(t => TRAER[t]);
  return `${cosas.length > 1 ? `${cosas.slice(0, -1).join(', ')}, o ${cosas.at(-1)}` : cosas[0]}.`;
}
