// Recordatorio (§6, Mensajero): vía banco a 45 días (dictamen, art. 23 fr. II); vía comercio a 5 días hábiles.
import type { Caso } from '@/contracts';
import { fechaLarga, hoyEn, instanteSeguimiento } from '@/lib/fechas';
import type { EntradaAvisosTipo, PlanAvisosTipo } from '../contrato';

const DIA_MS = 86_400_000;
const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function avisosCobro(caso: Caso, entrada: EntradaAvisosTipo): PlanAvisosTipo {
  const banco = caso.cobro?.via === 'banco';
  const programadoPara = banco && entrada.segundosSeguimiento === undefined
    ? new Date(entrada.ahora.getTime() + 45 * DIA_MS)
    : instanteSeguimiento(entrada.ahora, 'MX', entrada.segundosSeguimiento);
  if (!caso.persona) return { programadoPara, correo: null };
  const comercio = caso.hechos?.tienda ?? 'el comercio';
  const enlace = `${entrada.urlBase}/caso/${caso.id}`;
  const cuando = fechaLarga(hoyEn('MX', new Date(entrada.enviadoEn)));
  const saludo = banco
    ? `Hola, ${caso.persona.nombre}. El ${cuando} dejamos lista tu solicitud de aclaración del cargo de ${comercio}. ¿Tu banco ya te respondió?`
    : `Hola, ${caso.persona.nombre}. El ${cuando} enviamos tu carta a ${comercio} por el cobro. Revisa tu correo: ¿te respondieron?`;
  const cierre = banco
    ? 'Si no te respondieron, ya tenemos listo el texto para tu queja ante la Condusef. La presentas tú.'
    : 'Si no te respondieron, ya tenemos listo el texto para tu queja ante Profeco. La presentas tú.';
  return {
    programadoPara,
    correo: {
      asunto: banco ? `Revisa tu aclaración del cargo de ${comercio}` : `Hoy toca revisar tu reclamo a ${comercio}`,
      texto: `${saludo}\n\nAbrir mi caso: ${enlace}\n\n${cierre}`,
      html: [
        '<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1f;max-width:560px">',
        `<p style="margin:0 0 20px">${escapar(saludo)}</p>`,
        `<p style="margin:0 0 20px"><a href="${escapar(enlace)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Abrir mi caso</a></p>`,
        `<p style="margin:0;color:#6b6b73">${escapar(cierre)}</p>`,
        '</div>',
      ].join(''),
    },
  };
}
