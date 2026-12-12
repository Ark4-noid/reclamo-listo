// El escalamiento con lo que ya se sabe después de enviar (QA del 12-12, N1 y N1b).
import type { Caso, Escalamiento, RespuestaEmpresa } from '@/contracts';
import { hoyEn } from '@/lib/fechas';
import { obtenerModuloTipo } from './tipos';
import { SIN_RESPUESTA, fraseNoSirve } from './tipos/fraseRespuesta';

/**
 * El escalamiento del caso con el nombre con que la persona firmó, la fecha en que la carta salió
 * (no la del procesamiento) y si la empresa respondió. Lo arma el módulo del tipo, igual que al procesar.
 * Si el módulo no puede (un tipo o país sin escalamiento propio), queda el texto guardado, corregido lo
 * indispensable para no afirmar que no hubo respuesta.
 */
export function escalamientoTrasEnvio(caso: Caso, respuesta: RespuestaEmpresa = 'sin_respuesta'): Escalamiento | null {
  const previo = caso.escalamiento;
  if (!previo) return null;
  const enviadoEn = caso.envio?.enviadoEn ?? null;
  if (caso.pais && enviadoEn) {
    try {
      return obtenerModuloTipo(caso.tipo).escalamiento(caso, hoyEn(caso.pais, new Date(enviadoEn)), respuesta);
    } catch {
      // Sigue abajo con el texto guardado.
    }
  }
  if (respuesta !== 'no_sirve' || !previo.texto.includes(SIN_RESPUESTA)) return previo;
  return { ...previo, texto: previo.texto.replace(SIN_RESPUESTA, `. ${fraseNoSirve()}`).slice(0, 2500) };
}
