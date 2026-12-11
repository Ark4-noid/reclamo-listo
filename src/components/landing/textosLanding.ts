// Textos de la landing (direccion.md §5 con la addenda §11: concretos, sin tríadas ni lemas).
// Sin cifras propias: solo datos de la ley y del caso de demostración de Mariana.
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

// ── S2 · Caminos: lista editorial, una fila por camino, con un caso concreto (§11.3) ─────────
export type CaminoId = 'falla' | 'plazos' | 'vuelo' | 'cobro' | 'suscripcion';

export const CAMINOS: readonly { id: CaminoId; titulo: string; caso: string }[] = [
  {
    id: 'falla',
    titulo: 'Algo salió malo',
    caso: 'Una pantalla de $8,999 que dejó de encender a las dos semanas. La carta pide el cambio por una nueva y cita los artículos 92 y 93 de la Ley Federal de Protección al Consumidor.',
  },
  {
    id: 'plazos',
    titulo: 'Tus plazos',
    caso: 'Si la recibiste el 23 de noviembre, puedes reclamar por la falla hasta el 23 de enero. Te escribimos antes de esa fecha.',
  },
  {
    id: 'vuelo',
    titulo: 'Tu vuelo',
    caso: 'Si la aerolínea canceló o retrasó tu vuelo por su culpa, el artículo 47 Bis de la Ley de Aviación Civil fija un mínimo que te debe. Lo calculamos con el precio de tu boleto.',
  },
  {
    id: 'cobro',
    titulo: 'Un cobro de más',
    caso: 'El mismo cargo aparece dos veces en tu estado de cuenta. Escribimos la aclaración para el banco, que puedes pedir hasta 90 días naturales después de la fecha de corte.',
  },
  {
    id: 'suscripcion',
    titulo: 'Tu prueba gratis',
    caso: 'Un día antes de que te cobren, te llega la solicitud de cancelación ya escrita. Si quieres seguir con el servicio, no la envías.',
  },
];

/** Solo los caminos encendidos (mismas banderas que la entrada). */
export function caminosEncendidos(config: ConfigEntrada): CaminoId[] {
  const encendido: Record<CaminoId, boolean> = {
    falla: true,
    plazos: config.plazos,
    vuelo: config.vuelos,
    cobro: config.cobros,
    suscripcion: config.suscripciones,
  };
  return CAMINOS.map(c => c.id).filter(id => encendido[id]);
}

// ── S6 · Después ──────────────────────────────────────────────────────────────────────────
export function frasesSeguimiento(conChile: boolean): readonly string[] {
  return [
    'Antes de que venza un plazo te escribimos, con el siguiente paso ya redactado.',
    conChile
      ? 'Si la tienda no contesta, te dejamos escrita la queja para Profeco, o el reclamo para el SERNAC, con los pasos para presentarla. Quien la presenta eres tú.'
      : 'Si la tienda no contesta, te dejamos escrita la queja para Profeco con los pasos para presentarla. Quien la presenta eres tú.',
    'No hay cuenta que crear: tus casos quedan en este dispositivo y vuelves a ellos desde el enlace que te llega al correo.',
  ];
}

// ── S7 · Límites ──────────────────────────────────────────────────────────────────────────
export const NUNCA: readonly string[] = [
  'Entrar a tu cuenta, a tu banco o a tu correo. No pedimos contraseñas ni datos de tu tarjeta.',
  'Enviar algo que no aprobaste.',
  'Darte asesoría legal. Te mostramos la norma y los pasos; la decisión es tuya.',
  'Presentar nada ante la autoridad. Te dejamos la queja escrita y los pasos; quien la presenta eres tú.',
  'Prometer resultados. Pides lo que te corresponde y la empresa o el banco decide.',
];
/** Otra redacción que la del pie, para no repetir su texto. */
export const NOTA_LIMITES = 'En esta demostración, los envíos llegan a un buzón de prueba.';

// ── S3 · Equipo (los nombres y oficios salen de textos.ts) ───────────────────────────────
export const MENSAJERO = { nombre: 'Mensajero', oficio: 'Envía la carta cuando la apruebas' } as const;
