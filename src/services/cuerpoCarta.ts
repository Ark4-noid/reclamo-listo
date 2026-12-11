import { ErrorReclamo, parrafosCarta, type Caso, type Carta } from '@/contracts';
import { fechaLarga } from '@/lib/fechas';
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

