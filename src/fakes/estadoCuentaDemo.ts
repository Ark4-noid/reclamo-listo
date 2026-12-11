import type { Fecha, LecturaMovimientos } from '@/contracts';

/** Temporary stand-in until C9 supplies services/tipos/cobro/demo.ts. Entirely fictitious rows. */
export function estadoCuentaDemo(hoy: Fecha): LecturaMovimientos {
  return { legible: true, fechaCorte: hoy, movimientos: [
    { n: 1, fecha: hoy, comercio: 'Tienda Centro', comercioNormalizado: 'TIENDA CENTRO', monto: 1299, moneda: 'MXN' },
    { n: 2, fecha: hoy, comercio: 'Tienda Centro', comercioNormalizado: 'TIENDA CENTRO', monto: 1299, moneda: 'MXN' },
    { n: 3, fecha: hoy, comercio: 'Café Demo', comercioNormalizado: 'CAFE DEMO', monto: 85, moneda: 'MXN' },
  ] };
}
