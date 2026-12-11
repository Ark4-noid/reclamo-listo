import { Boleta, type Fecha, type TipoDocumento } from '@/contracts';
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

/** Lo que muestra el pase de demo (sin pasajero ni reservación: la imagen los trae como [OCULTO]). */
export function paseDemo(hoy: Fecha, sinFecha = false): Boleta {
  const base = resultadoEjemplo(undefined, hoy).boleta;
  return Boleta.parse({
    ...base, legible: true, tienda: 'Aero Demo', razonSocial: null, folio: null, observaciones: null,
    fechaCompra: !sinFecha && '2026-12-05' <= hoy ? '2026-12-05' : null, total: null, moneda: 'MXN', paisDetectado: 'MX',
    items: [{ ...base.items[0], descripcion: 'Vuelo AD 214 · MEX → GDL · Ciudad de México a Guadalajara · salida 07:40' }],
  });
}
