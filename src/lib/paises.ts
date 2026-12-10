import type { Moneda, Pais } from '@/contracts';

/** Países habilitados. El integrador agrega 'CL' cuando la base de Chile esté lista y probada. */
export const PAISES_ACTIVOS: readonly Pais[] = ['MX'];

export type DatosPais = {
  nombre: string;
  moneda: Moneda;
  zonaHoraria: string;
  /** Cómo se le dice al comprobante. */
  comprobante: 'ticket' | 'boleta';
  organismo: 'PROFECO' | 'SERNAC';
};

export const PAISES: Readonly<Record<Pais, DatosPais>> = {
  MX: { nombre: 'México', moneda: 'MXN', zonaHoraria: 'America/Mexico_City', comprobante: 'ticket', organismo: 'PROFECO' },
  CL: { nombre: 'Chile', moneda: 'CLP', zonaHoraria: 'America/Santiago', comprobante: 'boleta', organismo: 'SERNAC' },
};

export function paisActivo(pais: Pais): boolean {
  return PAISES_ACTIVOS.includes(pais);
}

export function monedaDe(pais: Pais): Moneda {
  return PAISES[pais].moneda;
}
