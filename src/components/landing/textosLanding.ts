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

// ── Fila de anclas (E.6-24: enlaces al empezar la landing, no una barra fija) ────────────────
export const ANCLAS: readonly { href: string; texto: string }[] = [
  { href: '#equipo', texto: 'El equipo' },
  { href: '#como', texto: 'Cómo trabaja' },
  { href: '#carta', texto: 'Tu carta' },
  { href: '#confianza', texto: 'Confianza' },
];

// ── Equipo: los siete en el orden real de trabajo, con su frase del libro de marca ──────────
// Nombres y oficios salen de textos.ts. El Mensajero no lleva personaje (decisión 7) y no va aquí.
export const EQUIPO: readonly { agente: AgenteId; frase: string }[] = [
  { agente: 'coordinador', frase: '«Escucha ya entendió. Lector, te toca el ticket.»' },
  { agente: 'lector', frase: '«Ya leí tu ticket: Coppel, 21 de noviembre.»' },
  { agente: 'escucha', frase: '«Te escuché. ¿Qué día dejó de prender?»' },
  { agente: 'derechos', frase: '«Sí, tienes derecho. Puedes reclamar hasta el 23 de enero.»' },
  { agente: 'detective', frase: '«Encontré dónde reclamar: atención a clientes.»' },
  { agente: 'redactor', frase: '«Tu carta está lista. Pide el cambio y cita la ley.»' },
  { agente: 'revisor', frase: '«Revisé fechas y montos. Todo calza.»' },
];

// ── Cómo trabaja: tres pasos y el hilo del caso de demostración de Mariana ──────────────────
export const PASOS_COMO: readonly { titulo: string; texto: string }[] = [
  { titulo: 'Cuentas qué pasó.', texto: 'Con tus palabras y una foto del ticket.' },
  { titulo: 'El equipo revisa.', texto: 'Datos, derechos y plazos, cada uno comparado con tu ticket y con la ley.' },
  { titulo: 'Apruebas y se envía.', texto: 'Antes de que venza un plazo te escribimos, con el siguiente paso ya redactado.' },
];

export const RELATO_HILO = 'Compré una pantalla en Coppel y a las dos semanas dejó de encender. Quiero que me la cambien.';

/** Lo que dice cada agente en el hilo. Entre «[ ]» va lo que se resalta (dato comparado con el ticket o la ley). */
export const HILO: readonly { agente: AgenteId; texto: string }[] = [
  { agente: 'coordinador', texto: 'Recibí tu caso. Lector y Escucha, empiezan ustedes.' },
  { agente: 'lector', texto: 'Ya leí tu ticket: [Coppel], folio [0045127], pantalla de 55" por [$8,999.00].' },
  { agente: 'escucha', texto: 'Te escuché: la recibiste el [23 de noviembre] y dejó de encender el [7 de diciembre].' },
  { agente: 'derechos', texto: 'Sí, tienes derecho: [artículos 92 y 93]. Puedes reclamar hasta el [23 de enero].' },
  { agente: 'detective', texto: 'Encontré dónde reclamar: atención a clientes de Coppel.' },
  { agente: 'redactor', texto: 'Tu carta está lista. Pide el cambio por una nueva y cita la ley.' },
  { agente: 'revisor', texto: 'Revisé fechas, folio y monto contra tu ticket. Todo calza. Falta tu aprobación.' },
];

// ── Carta de ejemplo (caso de demostración; sin selector de tono, decisión 8) ───────────────
export const CARTA_DEMO: readonly string[] = [
  'A quien corresponda:',
  'El [23 de noviembre de 2026] recibí una Pantalla LED 55" 4K Smart Vista V55U (ticket con folio [0045127]) por [$8,999.00 MXN]. El [7 de diciembre de 2026] dejó de encender.',
  'Con base en los [artículos 82, 92 y 93] de la Ley Federal de Protección al Consumidor, solicito el cambio del producto por uno nuevo.',
  'Mariana Torres',
];
export const NOTA_REVISOR = '«Revisé fechas y montos. Todo calza.»';
export const CHECKS_CARTA: readonly string[] = [
  'Fechas y montos comparados con tu ticket',
  'Artículos de la ley citados, con su fuente',
  'A quién va: el canal que encontró el Detective',
];

// ── Confianza: los límites de siempre, sin cambiar una palabra, en tres columnas ────────────
export const NUNCA: readonly string[] = [
  'Entrar a tu cuenta, a tu banco o a tu correo. No pedimos contraseñas ni datos de tu tarjeta.',
  'Enviar algo que no aprobaste.',
  'Darte asesoría legal. Te mostramos la norma y los pasos; la decisión es tuya.',
  'Presentar nada ante la autoridad. Te dejamos la queja escrita y los pasos; quien la presenta eres tú.',
  'Prometer resultados. Pides lo que te corresponde y la empresa o el banco decide.',
];
/** Cada columna agrupa frases de NUNCA por su índice; el texto no se toca. */
export const CONFIANZA: readonly { titulo: string; nunca: readonly number[]; privacidad?: true }[] = [
  { titulo: 'Nada sale sin tu sí', nunca: [1, 3] },
  { titulo: 'Tus datos, tuyos', nunca: [0], privacidad: true },
  { titulo: 'Sin promesas', nunca: [2, 4] },
];
/** Otra redacción que la del pie, para no repetir su texto. */
export const NOTA_LIMITES = 'En esta demostración, los envíos llegan a un buzón de prueba.';
