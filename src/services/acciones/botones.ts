// Bloque de acción de los correos (docs/spec/v2/05-correos-con-acciones.md §6; R8 y R9 de 10-cambios-de-revision.md).
// Función pura: el integrador la llama desde sus plantillas (`cuerpoAviso` y `cuerpoAvisoSuscripcion`).
//
// - Dos tokens distintos por correo: misma id, distinta acción, distinto `jti`.
// - Cada botón es un ENLACE a la página de confirmación: ningún enlace cambia estado por GET.
// - Sin ACTION_TOKEN_SECRET devuelve null y el correo sale como hoy, solo con «Abrir mi caso» (R9).
// - Determinista: el `jti` sale de un HMAC del secreto sobre (tipo, id, acción, vencimiento, efecto). `efecto` es
//   la identidad PERSISTIDA del correo (clave de idempotencia e instante guardados antes de enviar): un reintento
//   del mismo correo genera los mismos enlaces, así el proveedor recibe el mismo contenido con la misma clave, y
//   un aviso posterior (otro instante) tiene otros `jti`. Impredecible sin el secreto y distinto en cada botón.
import { createHmac } from 'node:crypto';
import type { Caso, OpcionAccion, Suscripcion } from '@/contracts';
import { firmarAccion } from '@/lib/accion';
import { obtenerEnv } from '@/lib/env';
import { sumarDias } from '@/lib/fechas';
import { PAR, type TipoAccion } from './dominio';

const DIA_MS = 86_400_000;
/** Vida de un caso: `VENCE_CASO_S` del repositorio (14 días). Una prueba comprueba que coinciden. */
export const VIDA_CASO_MS = 14 * DIA_MS;
/** Seguimiento: 30 días desde el recordatorio, nunca más que el caso (R8). */
const VIDA_SEGUIMIENTO_MS = 30 * DIA_MS;
/** Suscripción: hasta 7 días después del cobro, nunca más que el registro. */
const DIAS_DESPUES_DEL_COBRO = 7;

export const ETIQUETA: Readonly<Record<OpcionAccion, string>> = {
  resuelto: 'Sí, se resolvió',
  sin_respuesta: 'No me han respondido',
  cancelar: 'Cancelar',
  mantener: 'Mantener',
};

export type BotonAccion = { opcion: OpcionAccion; etiqueta: string; url: string };
export type BloqueAccion = { botones: [BotonAccion, BotonAccion]; html: string; texto: string };

const escapar = (t: string) => t
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** 16 bytes derivados del secreto: 22 caracteres base64url, como pide `CargaAccion.jti`. */
function jtiDe(secreto: string, t: TipoAccion, id: string, a: OpcionAccion, exp: number, efecto: string): string {
  return createHmac('sha256', secreto).update(`jti|${t}|${id}|${a}|${exp}|${efecto}`).digest().subarray(0, 16).toString('base64url');
}

/** Identidad persistida del recordatorio: su clave y su instante, guardados en el paso 9 antes del envío. */
export function efectoSeguimiento(caso: Pick<Caso, 'seguimiento'>): string {
  const s = caso.seguimiento;
  return s ? `${s.aviso?.clave ?? ''}|${s.programadoPara}` : '';
}

/** Identidad persistida del aviso de suscripción: su clave y su instante. */
export function efectoSuscripcion(s: Pick<Suscripcion, 'aviso'>): string {
  return s.aviso ? `${s.aviso.correo?.clave ?? ''}|${s.aviso.instante}` : '';
}

/**
 * Vencimiento (segundos) de los tokens del seguimiento: el del caso (R8). Los 30 días desde el recordatorio de
 * 05 §3 siempre terminan después, así que manda el caso. Depende solo de `creadoEn`: el plan de avisos se arma
 * antes de guardar `seguimiento`, y un reintento tiene que producir exactamente los mismos enlaces.
 */
export function vencimientoSeguimiento(caso: Pick<Caso, 'creadoEn' | 'seguimiento'>): number | null {
  const delCaso = Date.parse(caso.creadoEn) + VIDA_CASO_MS;
  const delRecordatorio = caso.seguimiento ? Date.parse(caso.seguimiento.programadoPara) + VIDA_SEGUIMIENTO_MS : Infinity;
  const hasta = Math.min(delCaso, delRecordatorio);
  return Number.isFinite(hasta) ? Math.floor(hasta / 1000) : null;
}

/** Vencimiento (segundos) de los tokens del aviso de suscripción. null: sin fecha de cobro. */
export function vencimientoSuscripcion(s: Pick<Suscripcion, 'venceEn' | 'datos'>): number | null {
  if (!s.datos) return null;
  // Fin del séptimo día después del cobro, en hora de México centro (UTC−6, sin horario de verano).
  const finCobro = Date.parse(`${sumarDias(s.datos.fechaCobro, DIAS_DESPUES_DEL_COBRO)}T23:59:59.000-06:00`);
  const hasta = Math.min(finCobro, Date.parse(s.venceEn));
  return Number.isFinite(hasta) ? Math.floor(hasta / 1000) : null;
}

/**
 * El secreto, del lector de entorno validado (`src/lib/env`, R9: menos de 32 caracteres no pasa el arranque).
 * null: la capacidad está apagada y el correo sale sin botones.
 */
export function secretoDeEntorno(): string | null {
  try {
    return obtenerEnv().ACTION_TOKEN_SECRET ?? null;
  } catch {
    return null; // entorno inválido: el arranque ya falló y lo dijo; la plantilla no agrega botones
  }
}

type Entrada = { t: TipoAccion; id: string; exp: number; efecto?: string; urlBase: string; secreto: string | null | undefined };

/** Los dos botones del correo, en el orden del par. null sin secreto (R9). */
export function botonesAccion({ t, id, exp, efecto = '', urlBase, secreto }: Entrada): BloqueAccion | null {
  const llave = secreto?.trim();
  if (!llave || llave.length < 32) return null;
  const base = urlBase.replace(/\/+$/, '');
  const boton = (a: OpcionAccion): BotonAccion => ({
    opcion: a,
    etiqueta: ETIQUETA[a],
    url: `${base}/a/${firmarAccion({ v: 1, t, id, a, exp, jti: jtiDe(llave, t, id, a, exp, efecto) }, llave)}`,
  });
  let botones: [BotonAccion, BotonAccion];
  try {
    botones = [boton(PAR[t][0]), boton(PAR[t][1])];
  } catch {
    // La carga no se puede firmar (id con otro formato, vencimiento fuera de rango, enlace demasiado largo):
    // el correo sale igual, sin botones, en vez de no salir.
    return null;
  }
  const nota = t === 'caso'
    ? 'Respondes desde el correo: al tocar un botón te pedimos confirmar.'
    : 'No cancelamos nada sin ti. Respondes desde el correo: al tocar un botón te pedimos confirmar.';
  const demo = 'Versión de demostración: los correos salen a un buzón de prueba.';

  // Los dos botones pesan lo mismo: mismo color, mismo borde, mismo tamaño. Nada empuja a una opción.
  const celda = (b: BotonAccion) => '<td style="padding:0 8px 12px 0" valign="top">'
    + '<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>'
    + '<td style="border:2px solid #1B1A17;border-radius:999px;background:#ffffff">'
    + `<a href="${escapar(b.url)}" style="display:inline-block;min-width:180px;padding:12px 20px;font-family:Helvetica,Arial,sans-serif;`
    + 'font-size:16px;line-height:20px;font-weight:bold;color:#1B1A17;text-decoration:none;text-align:center">'
    + `${escapar(b.etiqueta)}</a></td></tr></table></td>`;
  const html = [
    '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 8px"><tr>',
    botones.map(celda).join(''),
    '</tr></table>',
    `<p style="margin:0 0 8px;font-family:Helvetica,Arial,sans-serif;font-size:14px;line-height:1.5;color:#4C5A58">${escapar(nota)}</p>`,
    `<p style="margin:0 0 16px;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.5;color:#4C5A58">${escapar(demo)}</p>`,
  ].join('');
  const texto = [
    ...botones.map(b => `${b.etiqueta}: ${b.url}`),
    '',
    nota,
    demo,
  ].join('\n');
  return { botones, html, texto };
}

/** Correo de seguimiento: «Sí, se resolvió» · «No me han respondido». */
export function botonesSeguimiento(
  caso: Pick<Caso, 'id' | 'creadoEn' | 'seguimiento'>, urlBase: string, secreto: string | null | undefined,
): BloqueAccion | null {
  const exp = vencimientoSeguimiento(caso);
  return exp === null ? null : botonesAccion({ t: 'caso', id: caso.id, exp, efecto: efectoSeguimiento(caso), urlBase, secreto });
}

/** Aviso de suscripción: «Cancelar» · «Mantener». */
export function botonesSuscripcion(
  s: Pick<Suscripcion, 'id' | 'venceEn' | 'datos' | 'aviso'>, urlBase: string, secreto: string | null | undefined,
): BloqueAccion | null {
  const exp = vencimientoSuscripcion(s);
  return exp === null ? null : botonesAccion({ t: 'suscripcion', id: s.id, exp, efecto: efectoSuscripcion(s), urlBase, secreto });
}

export type CuerpoCorreo = { asunto: string; texto: string; html?: string };

/**
 * Agrega los botones a un cuerpo ya armado por el módulo del tipo: en el texto, después del primer párrafo
 * (el saludo); en el html, después del primer `</p>`. Sin bloque (sin secreto), devuelve el MISMO objeto.
 */
export function insertarBotones<T extends CuerpoCorreo>(cuerpo: T, bloque: BloqueAccion | null): T {
  if (!bloque) return cuerpo;
  const corte = cuerpo.texto.indexOf('\n\n');
  const texto = corte === -1
    ? `${cuerpo.texto}\n\n${bloque.texto}`
    : `${cuerpo.texto.slice(0, corte)}\n\n${bloque.texto}${cuerpo.texto.slice(corte)}`;
  if (cuerpo.html === undefined) return { ...cuerpo, texto };
  const cierre = cuerpo.html.indexOf('</p>');
  const html = cierre === -1
    ? `${cuerpo.html}${bloque.html}`
    : `${cuerpo.html.slice(0, cierre + 4)}${bloque.html}${cuerpo.html.slice(cierre + 4)}`;
  return { ...cuerpo, texto, html };
}

/** Enganche del paso 10 del mensajero (real y falso): el correo de seguimiento de CUALQUIER tipo. */
export function conBotonesSeguimiento<T extends CuerpoCorreo>(
  cuerpo: T, caso: Pick<Caso, 'id' | 'creadoEn' | 'seguimiento'>, urlBase: string, secreto: string | null = secretoDeEntorno(),
): T {
  return insertarBotones(cuerpo, botonesSeguimiento(caso, urlBase, secreto));
}

type SuscripcionConAviso = Pick<Suscripcion, 'id' | 'venceEn' | 'datos' | 'aviso'>;

/** Enganche del texto del aviso de suscripción. */
export function conBotonesSuscripcion(
  texto: string, s: SuscripcionConAviso, urlBase: string, secreto: string | null = secretoDeEntorno(),
): string {
  return insertarBotones({ asunto: '', texto }, botonesSuscripcion(s, urlBase, secreto)).texto;
}

const parrafos = (texto: string) => texto.split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
  .map(p => `<p style="margin:0 0 16px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#17211F">${escapar(p).replace(/\n/g, '<br>')}</p>`)
  .join('');

/**
 * Versión HTML del aviso de suscripción, con los botones con estilo, a partir del texto YA armado (con sus
 * enlaces). Sin secreto devuelve `{}`: el envío queda byte a byte como antes, solo texto (R9).
 */
export function htmlAvisoSuscripcion(
  texto: string, s: SuscripcionConAviso, urlBase: string, secreto: string | null = secretoDeEntorno(),
): { html?: string } {
  const bloque = botonesSuscripcion(s, urlBase, secreto);
  const corte = bloque ? texto.indexOf(bloque.texto) : -1;
  if (!bloque || corte === -1) return {};
  const html = `${parrafos(texto.slice(0, corte))}${bloque.html}${parrafos(texto.slice(corte + bloque.texto.length))}`;
  return { html: `<div style="max-width:560px">${html}</div>` };
}
