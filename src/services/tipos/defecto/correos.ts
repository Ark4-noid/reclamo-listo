import { cierreCarta, ErrorReclamo, type Caso, type PlazoRespuestaCarta } from '@/contracts';
import { fechaLarga, hoyEn } from '@/lib/fechas';
const ORGANISMO = { MX: 'Profeco', CL: 'el SERNAC' } as const;
const escapar = (t: string) => t
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** An in-flight retry uses the same version's frozen letter, including its requested reply time. */
export function plazoRespuestaAviso(caso: Caso): PlazoRespuestaCarta | undefined {
  const carta = caso.envio?.cartaVersion === caso.carta?.version ? caso.envio?.carta ?? caso.carta : caso.carta;
  return carta?.plazoRespuesta;
}

/** Recordatorio a la persona. Solo depende del caso y de la fecha de envío ya guardada. */
export function cuerpoAviso(caso: Caso, enviadoEn: string, urlBase: string): { asunto: string; texto: string; html: string } {
  if (!caso.persona || !caso.pais) throw new ErrorReclamo('DATOS_INVALIDOS');
  const tienda = caso.hechos?.tienda ?? 'la tienda';
  const enlace = `${urlBase}/caso/${caso.id}`;
  const plazo = plazoRespuestaAviso(caso);
  const pedido = plazo ? ` En la carta pediste: «${cierreCarta(plazo.dias, plazo.unidad)}»` : '';
  const saludo = `Hola, ${caso.persona.nombre}. El ${fechaLarga(hoyEn(caso.pais ?? 'MX', new Date(enviadoEn)))} enviamos tu reclamo a ${tienda}. Revisa tu correo: ¿te respondieron?${pedido}`;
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

