import { Boleta, type Fecha, type LecturaMovimientos, type TipoDocumento } from '@/contracts';
import { estadoCuentaDemo } from '@/services/tipos/cobro/demo';
import { resultadoEjemplo } from './casoEjemplo';

/**
 * Las imágenes de demo se reconocen por su contenido, no por el nombre del archivo: la interfaz real reduce
 * toda foto a un JPEG llamado «ticket.jpg», pero conserva sus medidas (todas miden menos de 1600 px).
 * Las medidas se leen de la cabecera PNG (IHDR) o JPEG (SOF); no hace OCR ni llama a red.
 */
export function medidasImagen(bytes: Uint8Array): { ancho: number; alto: number } | null {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50) return { ancho: v.getUint32(16), alto: v.getUint32(20) };
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marca = bytes[i + 1]!;
    if (marca >= 0xc0 && marca <= 0xcf && marca !== 0xc4 && marca !== 0xc8 && marca !== 0xcc) {
      return { alto: v.getUint16(i + 5), ancho: v.getUint16(i + 7) };
    }
    i += 2 + v.getUint16(i + 2);
  }
  return null;
}

const DEMOS: { ancho: number; alto: number; tipo: TipoDocumento; sinFecha?: true }[] = [
  { ancho: 764, alto: 314, tipo: 'pase_abordar' }, // demo/vuelo/pase-abordar-aero-demo.png
  { ancho: 764, alto: 316, tipo: 'pase_abordar', sinFecha: true }, // demo/vuelo/pase-abordar-aero-demo-sin-fecha.png
  { ancho: 780, alto: 1120, tipo: 'suscripcion' }, // demo/suscripcion/bienvenida-cine-demo.png
  { ancho: 900, alto: 640, tipo: 'boleta' }, // demo/mx/ticket-*.png
  { ancho: 560, alto: 420, tipo: 'estado_cuenta' }, // demo/mx/estado-cuenta-banco-demo.png
];

function demoDe(bytes: Uint8Array) {
  const m = medidasImagen(bytes);
  return m ? DEMOS.find(d => d.ancho === m.ancho && d.alto === m.alto) ?? null : null;
}

export function documentoDemo(bytes: Uint8Array): TipoDocumento | null {
  return demoDe(bytes)?.tipo ?? null;
}

/** El pase de demo sin fecha impresa: el módulo de vuelo tiene que preguntarla, nunca inventarla. */
export function paseDemoSinFecha(bytes: Uint8Array): boolean {
  return demoDe(bytes)?.sinFecha === true;
}

/** Corte impreso en demo/mx/estado-cuenta-banco-demo.png (scripts/generar-estado-cuenta-demo.ts). */
export const CORTE_ESTADO_CUENTA_DEMO = '2026-11-30';

/**
 * Lo que muestra el estado de cuenta de demo: Banco Demo, Ciudad de México, MXN, periodo del 1 al 30 de noviembre
 * de 2026 con año impreso. Antes de su fecha de corte, la imagen sería del futuro: se usa la lectura relativa a hoy.
 */
export function estadoCuentaDemoImagen(hoy: Fecha): LecturaMovimientos {
  if (hoy < CORTE_ESTADO_CUENTA_DEMO) return estadoCuentaDemo(hoy);
  const fila = (n: number, fecha: Fecha, comercio: string, monto: number) => ({
    n, fecha, comercio, comercioNormalizado: comercio.toUpperCase(), monto, moneda: 'MXN' as const,
  });
  return {
    legible: true,
    fechaCorte: CORTE_ESTADO_CUENTA_DEMO,
    movimientos: [
      fila(1, '2026-11-03', 'Super del Valle', 642.5),
      fila(2, '2026-11-07', 'Gasolinera Ruta Cinco', 800),
      fila(3, '2026-11-12', 'Tienda Centro', 1299),
      fila(4, '2026-11-12', 'Tienda Centro', 1299),
      fila(5, '2026-11-18', 'Cine Demo', 149),
      fila(6, '2026-11-24', 'Farmacia Sur', 215.9),
    ],
  };
}

/** Lo que muestra el pase de demo (sin pasajero ni reservación: la imagen los trae como [OCULTO]). */
export function paseDemo(hoy: Fecha, sinFecha = false): Boleta {
  const base = resultadoEjemplo(undefined, hoy).boleta;
  return Boleta.parse({
    ...base, legible: true, tienda: 'Aero Demo', razonSocial: null, folio: null, observaciones: null,
    fechaCompra: !sinFecha && '2026-12-05' <= hoy ? '2026-12-05' : null, total: null, moneda: 'MXN', paisDetectado: 'MX',
    items: [{ ...base.items[0], descripcion: 'Vuelo AD 214 · MEX → GDL · Ciudad de México a Guadalajara · salida 07:40' }],
  });
}
