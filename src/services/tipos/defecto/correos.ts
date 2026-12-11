import { ErrorReclamo, parrafosCarta, type Caso, type Carta } from '@/contracts';
import { fechaLarga, hoyEn } from '@/lib/fechas';
const ORGANISMO = { MX: 'Profeco', CL: 'el SERNAC' } as const;
const escapar = (t: string) => t
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function avisoDemo(canal: string | null): string {
  return `[Demostración de Reclamo Listo. Canal real encontrado: ${canal ?? 'ninguno'}. Este correo se envió a un buzón de prueba.]`;
}

/** Cuerpo de la carta a la empresa. Solo depende de datos que no cambian entre reintentos. */
export function cuerpoCarta(caso: Caso, carta: Carta, canal: string | null, parrafos: string[] = parrafosCarta(carta)): { texto: string; html: string } {
  if (!caso.persona) throw new ErrorReclamo('DATOS_INVALIDOS');
  const fecha = fechaLarga(carta.fecha);
  const texto = [
    avisoDemo(canal), fecha, carta.destinatario, ...parrafos, 'Atentamente,', `${caso.persona.nombre}\n${caso.persona.correo}`,
  ].join('\n\n');
  const p = (contenido: string, estilo = '') => `<p style="margin:0 0 16px;${estilo}">${contenido}</p>`;
  const html = [
    '<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1f;max-width:640px">',
    p(escapar(avisoDemo(canal)), 'color:#6b6b73;font-size:13px'),
    p(escapar(fecha), 'text-align:right'),
    p(`<strong>${escapar(carta.destinatario)}</strong>`),
    ...parrafos.map(x => p(escapar(x))),
    p('Atentamente,'),
    p(`<strong>${escapar(caso.persona.nombre)}</strong><br>${escapar(caso.persona.correo)}`),
    '</div>',
  ].join('');
  return { texto, html };
}

/** Recordatorio a la persona. Solo depende del caso y de la fecha de envío ya guardada. */
export function cuerpoAviso(caso: Caso, enviadoEn: string, urlBase: string): { asunto: string; texto: string; html: string } {
  if (!caso.persona || !caso.pais) throw new ErrorReclamo('DATOS_INVALIDOS');
  const tienda = caso.hechos?.tienda ?? 'la tienda';
  const enlace = `${urlBase}/caso/${caso.id}`;
  const saludo = `Hola, ${caso.persona.nombre}. El ${fechaLarga(hoyEn(caso.pais ?? 'MX', new Date(enviadoEn)))} enviamos tu reclamo a ${tienda}. Revisa tu correo: ¿te respondieron?`;
  const cierre = `Si no te respondieron, ya tenemos listo tu reclamo ante ${ORGANISMO[caso.pais]}.`;
  return {
    asunto: `Hoy toca revisar tu reclamo a ${tienda}`,
    texto: `${saludo}\n\nAbrir mi reclamo: ${enlace}\n\n${cierre}`,
    html: [
      '<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1f;max-width:560px">',
      `<p style="margin:0 0 20px">${escapar(saludo)}</p>`,
      `<p style="margin:0 0 20px"><a href="${escapar(enlace)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Abrir mi reclamo</a></p>`,
      `<p style="margin:0;color:#6b6b73">${escapar(cierre)}</p>`,
      '</div>',
    ].join(''),
  };
}

