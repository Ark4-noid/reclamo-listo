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

/** Bajo el héroe: para quién es y qué parte es de prueba. */
export const ALCANCE =
  'Hecho para reclamos de consumo en México. Versión de prueba: el correo llega a un buzón de demostración; la carta, la ley y los plazos sí se generan de verdad.';

// ── Equipo: los siete en el orden real de trabajo ──────────────────────────────────────────
// Nombres y oficios salen de textos.ts. El Mensajero no lleva personaje (decisión 7) y no va aquí.
export const EQUIPO: readonly AgenteId[] = ['coordinador', 'lector', 'escucha', 'derechos', 'detective', 'redactor', 'revisor'];

// ── Pestañas «Reclamo Listo para»: una historia de ejemplo y lo que entrega el equipo ─────────
// Personas, empresas y montos inventados: los mismos ejemplos que la guía (SeccionCaminosGuia).
export type FilaVista = { rotulo: string; texto: string; hoja?: true };
export type Pestana = { id: string; nombre: string; historia: string; agente: AgenteId; filas: readonly FilaVista[] };

/** Solo los caminos que la app atiende hoy, según las mismas banderas que la entrada. */
export function pestanas(config: ConfigEntrada): readonly Pestana[] {
  const todas: readonly (Pestana & { activa: boolean })[] = [
    {
      id: 'compra',
      activa: true,
      nombre: 'Tu compra',
      historia: 'Mariana compró una pantalla y a las dos semanas dejó de encender. Subió la foto del ticket.',
      agente: 'derechos',
      filas: [
        { rotulo: 'Veredicto', texto: 'Sí, tienes derecho a reclamar: [artículos 92 y 93].' },
        { rotulo: 'Plazo', texto: 'Puedes reclamar hasta el [23 de enero].' },
        { rotulo: 'Carta', texto: 'Solicito el cambio del producto por uno nuevo, con base en la Ley Federal de Protección al Consumidor.', hoja: true },
      ],
    },
    {
      id: 'suscripcion',
      activa: config.suscripciones,
      nombre: 'Tu suscripción',
      historia: 'Mariana activó una prueba gratis de «Cine Demo». No quería que el cobro la tomara por sorpresa.',
      agente: 'lector',
      filas: [
        { rotulo: 'Lo que leímos', texto: 'Te cobrarían [$149.00] el [19 de diciembre].' },
        { rotulo: 'Aviso', texto: 'Te avisamos un día antes: el [18 de diciembre].' },
        { rotulo: 'Cancelación', texto: 'Queda preparada. Tú eliges «Cancelar» o «Mantener».', hoja: true },
      ],
    },
    {
      id: 'vuelo',
      activa: config.vuelos,
      nombre: 'Tu vuelo',
      historia: 'A Mariana le cancelaron el vuelo AD 214 de «Aero Demo». Subió su pase de abordar y contestó cuatro preguntas.',
      agente: 'derechos',
      filas: [
        { rotulo: 'Veredicto', texto: 'Puedes reclamar a la aerolínea, según la [Ley de Aviación Civil].' },
        { rotulo: 'Lo que pides', texto: 'El reembolso de tu boleto: [$1,749.00].' },
        { rotulo: 'Carta', texto: 'Solicito el reembolso del boleto del vuelo AD 214, que fue cancelado.', hoja: true },
      ],
    },
    {
      id: 'cobro',
      activa: config.cobros,
      nombre: 'Tu cobro repetido',
      historia: 'En el estado de cuenta de Mariana hay dos cargos iguales de «Tienda Centro» el mismo día. Ella marcó el segundo.',
      agente: 'lector',
      filas: [
        { rotulo: 'Lo que leímos', texto: 'Posible repetido: dos cargos de [$1,299.00].' },
        { rotulo: 'Lo que pides', texto: 'Que te devuelvan el segundo cargo.' },
        { rotulo: 'Carta', texto: 'Solicito la devolución del cargo de $1,299.00, cobrado dos veces el mismo día.', hoja: true },
      ],
    },
    {
      id: 'plazos',
      activa: config.plazos,
      nombre: 'Tus plazos',
      historia: 'Mariana compró una licuadora en línea y todavía no tiene un problema. Guardó sus fechas por si acaso.',
      agente: 'coordinador',
      filas: [
        { rotulo: 'Para arrepentirte', texto: 'Hasta qué día puedes devolverla, cuando aplica.' },
        { rotulo: 'Garantía', texto: 'Hasta cuándo te sirve.' },
        { rotulo: 'Avisos', texto: 'Te escribimos antes de que venza cada plazo.', hoja: true },
      ],
    },
  ];
  return todas.filter(p => p.activa).map(({ id, nombre, historia, agente, filas }) => ({ id, nombre, historia, agente, filas }));
}

// ── Carrusel: cosas que la gente reclama, sin nombres de empresas ───────────────────────────
type Motivo = { texto: string; requiere?: 'suscripciones' | 'vuelos' | 'cobros' };
const MOTIVOS: readonly (readonly Motivo[])[] = [
  [
    { texto: 'Producto que llegó roto' },
    { texto: 'Me cobraron dos veces', requiere: 'cobros' },
    { texto: 'Vuelo retrasado 4 horas', requiere: 'vuelos' },
    { texto: 'No me dejan cancelar', requiere: 'suscripciones' },
    { texto: 'No me respetan la garantía' },
    { texto: 'Llegó otra cosa' },
  ],
  [
    { texto: 'Dejó de encender' },
    { texto: 'La prueba gratis se cobró', requiere: 'suscripciones' },
    { texto: 'Vuelo cancelado', requiere: 'vuelos' },
    { texto: 'Un cargo que no reconozco', requiere: 'cobros' },
    { texto: 'Me arrepentí de la compra' },
    { texto: 'No era lo que ofrecían' },
  ],
];

/** Las filas del carrusel, solo con lo que la app atiende hoy. */
export function filasCarrusel(config: ConfigEntrada): readonly (readonly string[])[] {
  return MOTIVOS.map(fila => fila.filter(m => !m.requiere || config[m.requiere]).map(m => m.texto));
}

// ── El hilo del caso de demostración de Mariana ─────────────────────────────────────────────
export const RELATO_HILO = 'Compré una pantalla y dejó de encender. Quiero que me la cambien.';

/** Lo que dice cada agente en el hilo. Entre «[ ]» va lo que se resalta (dato comparado con el ticket o la ley). */
export const HILO: readonly { agente: AgenteId; texto: string }[] = [
  { agente: 'lector', texto: 'Leí tu ticket: pantalla de 55" por [$8,999.00].' },
  { agente: 'derechos', texto: 'Tienes derecho: [artículos 92 y 93]. Puedes reclamar hasta el [23 de enero].' },
  { agente: 'redactor', texto: 'Tu carta está lista. Pide el cambio y cita la ley.' },
  { agente: 'revisor', texto: 'Todo calza con tu ticket. Falta tu aprobación.' },
];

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
