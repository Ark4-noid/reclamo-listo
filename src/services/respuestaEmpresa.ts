// El escalamiento con lo que ya se sabe después de enviar (QA del 12-12, N1 y N1b).
import type { Caso, Escalamiento, RespuestaEmpresa } from '@/contracts';
import { fechaLarga, hoyEn } from '@/lib/fechas';
import { SIN_RESPUESTA, fraseNoSirve } from './tipos/fraseRespuesta';

/** Lo que escriben las plantillas cuando la queja se arma antes de la firma. */
const MARCA_NOMBRE = '[Tu nombre]';
/** «El 12 de diciembre de 2026 envié …»: la frase del envío, igual en las plantillas de todos los tipos. */
const FRASE_ENVIO = /\bEl \d{1,2} de [a-záéíóúñ]+ de \d{4} envié /;

/**
 * La queja para la autoridad se arma al procesar, antes de la firma y del envío. Esto la completa con lo que
 * de verdad pasó, sin tocar nada más del texto guardado:
 * - el nombre con que firmó la persona, en vez del marcador;
 * - la fecha en que salió la carta, en vez de la del procesamiento;
 * - con `no_sirve`, que la empresa respondió y su respuesta no resuelve el problema, en vez de «no he recibido
 *   respuesta» (esa frase solo es verdad si no respondieron).
 * Es idempotente: aplicarla otra vez no cambia el resultado.
 */
export function escalamientoTrasEnvio(caso: Caso, respuesta: RespuestaEmpresa = 'sin_respuesta'): Escalamiento | null {
  const previo = caso.escalamiento;
  if (!previo) return null;
  let texto = previo.texto;

  const nombre = caso.persona?.nombre.trim();
  if (nombre) texto = texto.split(MARCA_NOMBRE).join(nombre);

  const enviadoEn = caso.envio?.enviadoEn;
  if (caso.pais && enviadoEn) {
    const fecha = fechaLarga(hoyEn(caso.pais, new Date(enviadoEn)));
    texto = texto.replace(FRASE_ENVIO, () => `El ${fecha} envié `);
  }

  if (respuesta === 'no_sirve') {
    const quien = caso.tipo === 'vuelo' ? 'La aerolínea' : 'La empresa';
    texto = texto.split(SIN_RESPUESTA).join(`. ${fraseNoSirve(quien)}`);
  }

  return texto === previo.texto ? previo : { ...previo, texto: texto.slice(0, 2500) };
}
