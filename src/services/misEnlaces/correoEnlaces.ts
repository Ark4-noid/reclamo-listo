// Correo «Tus enlaces de Reclamo Listo» (docs/spec/v2/04-mis-casos.md §2).
// Encabezado con el símbolo de la marca, como los correos del boceto (pantallas 16 y 18). Sin botones de
// acción ni tokens: cada caso lleva su enlace normal. En modo demostración lo dice: «buzón de prueba».

export type EnlaceCaso = {
  /** «Tienda Centro», «Cine Demo». */
  titulo: string;
  /** «Reclamo», «Suscripción», «Plazos». */
  tipoTexto: string;
  estadoTexto: string;
  url: string;
};

export const ASUNTO_ENLACES = 'Tus enlaces de Reclamo Listo';

const escapar = (t: string) => t
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// El símbolo en los colores claros de la marca: el correo no sigue el modo oscuro.
const SIMBOLO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 2 40 45" width="24" height="27" aria-hidden="true" style="vertical-align:middle">'
  + '<path d="M8 12a7 7 0 0 1 7-7h18a7 7 0 0 1 7 7V41l-4 3l-4-3l-4 3l-4-3l-4 3l-4-3l-4 3l-4-3Z" fill="#1B1A17"/>'
  + '<path d="M16 24.5l5.5 5.5L32 18.5" fill="none" stroke="#FF7A59" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const NOTA_DEMO = 'Esto es una demostración de Reclamo Listo: este correo llega a un buzón de prueba.';
const PIE = 'Recibes este correo porque pediste tus enlaces en Reclamo Listo. Si no fuiste tú, ignóralo: nadie puede ver tus casos sin estos enlaces.';
const INTRO = 'Estos son los casos que hiciste con este correo. Cada enlace abre tu caso; guárdalos.';

/** Texto y HTML del correo. `demostracion` agrega la nota del buzón de prueba. */
export function correoEnlaces(casos: EnlaceCaso[], o: { demostracion: boolean }): { asunto: string; texto: string; html: string } {
  const lineas = casos.map(c => `- ${c.titulo} (${c.tipoTexto}) · ${c.estadoTexto}\n  Abrir: ${c.url}`);
  const texto = [
    ...(o.demostracion ? [`[${NOTA_DEMO}]`, ''] : []),
    INTRO, '', ...lineas, '', PIE,
  ].join('\n');

  const filas = casos.map(c => [
    '<tr><td style="padding:12px 0;border-top:1px solid #E2D9C8">',
    `<div style="font-weight:bold;font-size:17px">${escapar(c.titulo)} <span style="font-weight:normal;font-size:14px;color:#5F594E">· ${escapar(c.tipoTexto)}</span></div>`,
    `<div style="font-size:15px;color:#5F594E;margin:2px 0 6px">${escapar(c.estadoTexto)}</div>`,
    `<a href="${escapar(c.url)}" style="color:#A83C24;font-weight:bold">Abrir</a>`,
    '</td></tr>',
  ].join('')).join('');

  const html = [
    '<div style="background:#EFE8DA;padding:20px 12px;font-family:Helvetica,Arial,sans-serif;color:#1B1A17">',
    '<div style="max-width:520px;margin:0 auto;background:#F6F1E7;border:1px solid #E2D9C8;border-radius:14px;overflow:hidden">',
    `<div style="padding:14px 20px;background:#FFFCF6;border-bottom:1px solid #E2D9C8;font-weight:800;font-size:18px">${SIMBOLO} <span style="vertical-align:middle">reclamo <span style="color:#A83C24;font-family:Georgia,serif;font-style:italic;font-weight:normal">listo</span></span></div>`,
    '<div style="padding:22px 20px;font-size:16px;line-height:1.5">',
    o.demostracion ? `<p style="margin:0 0 14px;padding:10px 12px;background:#FBEBCB;border-radius:10px;font-size:14px">${escapar(NOTA_DEMO)}</p>` : '',
    `<h1 style="margin:0 0 8px;font-size:22px;line-height:1.25">${escapar(ASUNTO_ENLACES)}</h1>`,
    `<p style="margin:0 0 8px">${escapar(INTRO)}</p>`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${filas}</table>`,
    '</div>',
    `<div style="padding:14px 20px;border-top:1px solid #E2D9C8;font-size:13px;color:#5F594E">${escapar(PIE)}</div>`,
    '</div></div>',
  ].join('');

  return { asunto: ASUNTO_ENLACES, texto, html };
}
