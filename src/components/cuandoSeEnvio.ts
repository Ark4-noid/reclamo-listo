// Fecha y hora del envío tal como se leen en el país del caso, no en la zona del navegador:
// así coinciden con la fecha de la carta.
import type { Pais } from '@/contracts';
import { fechaSinAnio, hoyEn } from '@/lib/fechas';
import { PAISES } from '@/lib/paises';

/** '22:15' en la zona horaria del país. */
export function horaEn(pais: Pais, instante: Date): string {
  const formato = new Intl.DateTimeFormat('en-GB', {
    timeZone: PAISES[pais].zonaHoraria, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const p = Object.fromEntries(formato.formatToParts(instante).map(x => [x.type, x.value]));
  return `${p.hour}:${p.minute}`;
}

/** «Hoy, 15:02», o «9 de diciembre, 15:02» si el envío fue otro día en el país del caso. */
export function cuandoSeEnvio(iso: string, pais: Pais, ahora: Date): string {
  const envio = new Date(iso);
  const dia = hoyEn(pais, envio);
  const hora = horaEn(pais, envio);
  return dia === hoyEn(pais, ahora) ? `Hoy, ${hora}` : `${fechaSinAnio(dia)}, ${hora}`;
}
