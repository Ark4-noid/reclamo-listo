// Diccionario de la interfaz (docs/spec/05-ui.md). Resuelve las variantes por país
// y guarda los nombres con los que se le habla a la persona del equipo.
import type { AgenteId, Escalamiento, Herramienta, Pais } from '@/contracts';
import type { EstadoTarjeta, EtapaId } from './reductorEventos';

/** México: «ticket». Chile: «boleta». */
export function comprobante(pais: Pais): 'ticket' | 'boleta' {
  return pais === 'CL' ? 'boleta' : 'ticket';
}

/** «tu ticket» · «tu boleta» */
export function tuComprobante(pais: Pais): string {
  return `tu ${comprobante(pais)}`;
}

export const AGENTES: Readonly<Record<AgenteId, { nombre: string; oficio: string }>> = {
  coordinador: { nombre: 'Coordinador', oficio: 'Reparte el trabajo' },
  lector: { nombre: 'Lector', oficio: 'Lee tu ticket' },
  escucha: { nombre: 'Escucha', oficio: 'Entiende lo que contaste' },
  derechos: { nombre: 'Derechos', oficio: 'Busca qué ley te respalda' },
  detective: { nombre: 'Detective', oficio: 'Encuentra dónde reclamar' },
  redactor: { nombre: 'Redactor', oficio: 'Escribe tu carta' },
  revisor: { nombre: 'Revisor', oficio: 'Cuida el tono y los datos' },
};

/** Oficio del agente con la palabra del país («Lee tu boleta» en Chile). */
export function oficioDe(agente: AgenteId, pais: Pais): string {
  const oficio = AGENTES[agente].oficio;
  return pais === 'CL' ? oficio.replace('ticket', 'boleta') : oficio;
}

/** Título de «enviado», el mismo en todos los caminos en que sale una carta (ticket, vuelo y cobro al comercio). */
export const TITULO_ENVIADO = 'Tu carta va en camino.';
/** La frase del título que va en cursiva de marca. */
export const TITULO_ENVIADO_DESTACADA = 'en camino';

export const ESTADO_TARJETA: Readonly<Record<EstadoTarjeta, string>> = {
  espera: 'En espera',
  trabajando: 'Trabajando…',
  listo: 'Listo',
  problema: 'Con un problema',
};

export const ETAPA_NOMBRE: Readonly<Record<EtapaId, string>> = {
  entender: 'Entender',
  investigar: 'Investigar',
  escribir: 'Escribir',
};

/** Qué hace cada herramienta, en palabras de la persona. */
export const HERRAMIENTA_NOMBRE: Readonly<Record<Herramienta, string>> = {
  transcribir: 'Escucha la nota de voz',
  ver_imagen: 'Mira la foto',
  consultar_ley: 'Consulta la ley',
  calcular_plazo: 'Calcula el plazo',
  buscar_web: 'Busca en internet',
  leer_pagina: 'Abre la página',
  directorio: 'Revisa el directorio',
  escribir: 'Escribe',
  validar: 'Compara los datos',
  revisar: 'Revisa el tono',
  calcular_compensacion: 'Calcula la compensación',
  detectar_anomalias: 'Compara los cobros',
};

export const PASOS_BARRA = ['Contar', 'El equipo trabaja', 'Tú apruebas', 'Enviado'] as const;

/** Advertencia del escenario `revisar_garantia` (docs/spec/04-base-legal.md). */
export const ADVERTENCIA_GARANTIA: Readonly<Record<Pais, string>> = {
  MX: 'Ya pasaron los dos meses para la reclamación directa del artículo 92. No podemos determinar tu situación sin revisar tu garantía: la tienda o el fabricante pueden cubrirte por más tiempo. La carta pide que la hagan efectiva.',
  CL: 'Ya pasaron los 6 meses de la garantía legal. No podemos determinar tu situación sin revisar la garantía de la tienda o del fabricante, que puede ser más larga.',
};

/** Cómo se nombra al organismo: «Profeco» · «ante el SERNAC». */
export const ORGANISMO: Readonly<Record<Escalamiento['organismo'], { nombre: string; ante: string }>> = {
  PROFECO: { nombre: 'Profeco', ante: 'ante Profeco' },
  SERNAC: { nombre: 'SERNAC', ante: 'ante el SERNAC' },
  CONDUSEF: { nombre: 'Condusef', ante: 'ante Condusef' },
};

export const SIN_CONEXION = 'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.';

/** Dominio de una dirección, sin «www.». Si no se puede leer, la dirección tal cual. */
export function dominioDe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Primera letra en mayúscula («artículo 82…» → «Artículo 82…»). */
export function conMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
