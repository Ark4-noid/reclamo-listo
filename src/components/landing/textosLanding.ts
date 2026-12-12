// Textos de la landing (marca 2.0: docs/diseno/v3/landing.html con las decisiones de alineación 2, 7, 8 y 9).
// Sin cifras propias: solo datos de la ley y del caso de demostración de Mariana.
import type { AgenteId } from '@/contracts';
import type { ConfigEntrada } from '../entrada/motorEntrada';
import { opcionesTipo, type TipoElegible } from '../entrada/motorEntrada';

// ── S1 · Héroe ────────────────────────────────────────────────────────────────────────────
/** El único rótulo en mono y mayúsculas de toda la página (§11.6). */
export const ROTULO_HEROE = 'Tú lo cuentas, nosotros reclamamos';
export const ENLACE_EQUIPO = 'Mira cómo trabaja tu equipo';
/** Va después de la frase que fija la prueba, en el mismo párrafo. */
export const CONFIANZA_EXTRA = 'Tu nombre y tu correo, recién cuando la carta está lista.';

function enLista(cosas: readonly string[]): string {
  return cosas.length > 1 ? `${cosas.slice(0, -1).join(', ')} o ${cosas.at(-1)}` : (cosas[0] ?? '');
}

/** Nombra solo lo que la app atiende hoy, según las banderas. */
export function bajadaHeroe(config: ConfigEntrada): string {
  const fotos = enLista(['del ticket', ...(config.vuelos ? ['del pase de abordar'] : []), ...(config.cobros ? ['del estado de cuenta'] : [])]);
  return `Tomas una foto ${fotos} y te devolvemos la carta escrita. A la empresa le llega solo si tú la apruebas.`;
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

// ── Equipo: los siete en el orden real de trabajo ──────────────────────────────────────────
// Nombres y oficios salen de textos.ts. El Mensajero no lleva personaje (decisión 7) y no va aquí.
export const EQUIPO: readonly AgenteId[] = ['coordinador', 'lector', 'escucha', 'derechos', 'detective', 'redactor', 'revisor'];

// ── Cómo trabaja: tres pasos y el hilo del caso de demostración de Mariana ──────────────────
export const PASOS_COMO: readonly { titulo: string; texto: string }[] = [
  { titulo: 'Cuentas qué pasó.', texto: 'Con una foto del ticket.' },
  { titulo: 'El equipo revisa.', texto: 'Datos, derechos y plazos.' },
  { titulo: 'Apruebas y se envía.', texto: 'Te avisamos antes de que venza un plazo.' },
];

export const RELATO_HILO = 'Compré una pantalla en Coppel y dejó de encender. Quiero que me la cambien.';

/** Lo que dice cada agente en el hilo. Entre «[ ]» va lo que se resalta (dato comparado con el ticket o la ley). */
export const HILO: readonly { agente: AgenteId; texto: string }[] = [
  { agente: 'lector', texto: 'Leí tu ticket: [Coppel], pantalla de 55" por [$8,999.00].' },
  { agente: 'derechos', texto: 'Tienes derecho: [artículos 92 y 93]. Puedes reclamar hasta el [23 de enero].' },
  { agente: 'redactor', texto: 'Tu carta está lista. Pide el cambio y cita la ley.' },
  { agente: 'revisor', texto: 'Todo calza con tu ticket. Falta tu aprobación.' },
];

// ── Carta de ejemplo (caso de demostración; sin selector de tono, decisión 8) ───────────────
export const CARTA_DEMO: readonly string[] = [
  'A quien corresponda:',
  'El [23 de noviembre de 2026] recibí una Pantalla LED 55" 4K Smart Vista V55U (ticket con folio [0045127]) por [$8,999.00 MXN]. El [7 de diciembre de 2026] dejó de encender.',
  'Con base en los [artículos 82, 92 y 93] de la Ley Federal de Protección al Consumidor, solicito el cambio del producto por uno nuevo.',
  'Mariana Torres',
];
export const NOTA_REVISOR = '«Revisé fechas y montos. Todo calza.»';

/** Los límites con su redacción completa: los lista la guía (SeccionPrivacidad). La landing los resume abajo. */
export const NUNCA: readonly string[] = [
  'Entrar a tu cuenta, a tu banco o a tu correo. No pedimos contraseñas ni datos de tu tarjeta.',
  'Enviar algo que no aprobaste.',
  'Darte asesoría legal. Te mostramos la norma y los pasos; la decisión es tuya.',
  'Presentar nada ante la autoridad. Te dejamos la queja escrita y los pasos; quien la presenta eres tú.',
  'Prometer resultados. Pides lo que te corresponde y la empresa o el banco decide.',
];

// ── Confianza: los límites de siempre, una frase por columna ────────────────────────────────
export const CONFIANZA: readonly { titulo: string; texto: string; privacidad?: true }[] = [
  { titulo: 'Nada sale sin tu sí', texto: 'No enviamos nada que no aprobaste. Ante la autoridad, la queja la presentas tú.' },
  { titulo: 'Tus datos, tuyos', texto: 'No entramos a tu cuenta, tu banco ni tu correo. No pedimos contraseñas ni datos de tu tarjeta.', privacidad: true },
  { titulo: 'Sin promesas', texto: 'No es asesoría legal ni prometemos resultados: la empresa o el banco decide.' },
];
/** Otra redacción que la del pie, para no repetir su texto. */
export const NOTA_LIMITES = 'En esta demostración, los envíos llegan a un buzón de prueba.';
