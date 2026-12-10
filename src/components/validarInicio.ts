// Qué le falta al formulario de inicio para poder enviarse (docs/spec/05-ui.md, sección 2).
import { RELATO_MIN, type Pais } from '@/contracts';
import { comprobante } from './textos';

export type DatosInicio = {
  relato: string;
  tieneNotaDeVoz: boolean;
  tieneFoto: boolean;
  nombre: string;
  correo: string;
};

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function correoValido(correo: string): boolean {
  return CORREO.test(correo.trim());
}

/** Lista de lo que falta, en el orden de la pantalla. Vacía = se puede enviar. */
export function loQueFalta(datos: DatosInicio, pais: Pais): string[] {
  const falta: string[] = [];
  if (!datos.tieneNotaDeVoz && datos.relato.trim().length < RELATO_MIN) falta.push('contarnos qué pasó');
  if (!datos.tieneFoto) falta.push(`la foto de tu ${comprobante(pais)}`);
  if (datos.nombre.trim().length < 2) falta.push('tu nombre');
  if (!correoValido(datos.correo)) falta.push(datos.correo.trim() === '' ? 'tu correo' : 'un correo válido');
  return falta;
}

/** «a», «a y b», «a, b y c». */
export function enLista(partes: readonly string[]): string {
  if (partes.length <= 1) return partes[0] ?? '';
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}
