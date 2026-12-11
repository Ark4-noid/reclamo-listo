// Estado de cuenta de demostración (§5): ficticio, hecho por el equipo, de «Banco Demo».
// Sin número de cuenta, saldo, límite ni titular. Fechas relativas a hoy para que nunca sean futuras.
import type { Fecha } from '@/contracts';
import { sumarDias } from '@/lib/fechas';
import type { LecturaMovimientos } from './borde';

export const BANCO_DEMO = 'Banco Demo';

export function estadoCuentaDemo(hoy: Fecha): LecturaMovimientos {
  const fila = (n: number, dias: number, comercio: string, monto: number) => ({
    n, fecha: sumarDias(hoy, -dias), comercio, comercioNormalizado: comercio.toUpperCase(), monto, moneda: 'MXN' as const,
  });
  return {
    legible: true,
    fechaCorte: sumarDias(hoy, -2),
    movimientos: [
      fila(1, 11, 'Super del Valle', 642.5),
      fila(2, 10, 'Gasolinera Ruta Cinco', 800),
      fila(3, 9, 'Tienda Centro', 1299),
      fila(4, 9, 'Tienda Centro', 1299),
      fila(5, 7, 'Cine Demo', 149),
      fila(6, 5, 'Farmacia Sur', 215.9),
    ],
  };
}
