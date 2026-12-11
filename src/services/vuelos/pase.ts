// Del pase de abordar a los datos del vuelo (07 §4, Lector). El Lector común devuelve una Boleta;
// aquí se interpreta como pase y se descarta todo lo que pueda identificar a la persona:
// el nombre del pasajero y la clave de reservación nunca pasan a un texto guardado (EV-80).
import type { Boleta, Clasificacion, Fecha } from '@/contracts';

export type DatosPase = {
  aerolinea: string;
  numero: string;
  fecha: Fecha;
  origen: string;
  destino: string;
  precioBoleto: number | null;
};

/** Aeropuertos y ciudades con vuelos nacionales en México: código IATA → nombre que se muestra. */
const AEROPUERTOS_MX: Readonly<Record<string, string>> = {
  MEX: 'Ciudad de México', NLU: 'Ciudad de México', GDL: 'Guadalajara', MTY: 'Monterrey',
  CUN: 'Cancún', TIJ: 'Tijuana', SJD: 'Los Cabos', PVR: 'Puerto Vallarta', MID: 'Mérida',
  OAX: 'Oaxaca', VER: 'Veracruz', BJX: 'León', QRO: 'Querétaro', CUL: 'Culiacán',
  HMO: 'Hermosillo', CJS: 'Ciudad Juárez', CUU: 'Chihuahua', AGU: 'Aguascalientes',
  SLP: 'San Luis Potosí', TRC: 'Torreón', MZT: 'Mazatlán', ACA: 'Acapulco', HUX: 'Huatulco',
  PBC: 'Puebla', TAM: 'Tampico', VSA: 'Villahermosa', TGZ: 'Tuxtla Gutiérrez', CME: 'Ciudad del Carmen',
  ZIH: 'Zihuatanejo', LAP: 'La Paz', MXL: 'Mexicali', ZCL: 'Zacatecas', DGO: 'Durango',
  CPE: 'Campeche', CTM: 'Chetumal', TAP: 'Tapachula', MLM: 'Morelia', REX: 'Reynosa', TLC: 'Toluca',
};
const CIUDADES_MX = new Set(Object.values(AEROPUERTOS_MX).map(normal));
/** Destinos frecuentes fuera de México: sirven para detectar un vuelo internacional (EV-81). */
const FUERA_DE_MX = new Set([
  'LAX', 'JFK', 'MIA', 'ORD', 'DFW', 'IAH', 'SFO', 'LAS', 'MAD', 'BOG', 'LIM', 'SCL', 'GUA', 'SJO', 'PTY', 'HAV', 'YYZ',
  'los angeles', 'nueva york', 'new york', 'miami', 'chicago', 'dallas', 'houston', 'san francisco', 'las vegas',
  'madrid', 'bogota', 'lima', 'santiago de chile', 'guatemala', 'san jose', 'panama', 'la habana', 'toronto',
].map(normal));

function normal(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

const corto = (texto: string, max: number) => (texto.length <= max ? texto : texto.slice(0, max).trimEnd());

/** Nombre legible para un código IATA o una ciudad; conserva lo escrito si no lo reconoce. */
export function lugarLegible(texto: string): string {
  const codigo = texto.trim().toUpperCase();
  return AEROPUERTOS_MX[codigo] ?? corto(texto.trim(), 60);
}

/** 'MX' si el lugar es de México, 'otro' si consta que no, null si no se sabe. */
export function paisDeLugar(texto: string): 'MX' | 'otro' | null {
  const n = normal(texto);
  if (AEROPUERTOS_MX[texto.trim().toUpperCase()] || CIUDADES_MX.has(n)) return 'MX';
  if (FUERA_DE_MX.has(n)) return 'otro';
  return null;
}

/** La ruta queda en México salvo que un extremo conste fuera. No se infiere más que eso. */
export function rutaNacional(origen: string, destino: string): boolean {
  return paisDeLugar(origen) !== 'otro' && paisDeLugar(destino) !== 'otro';
}

const NUMERO_VUELO = /\b([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?-?(\d{1,4})\b/;

export function numeroDeVuelo(texto: string | null | undefined): string | null {
  if (!texto) return null;
  // Sin pasar a mayúsculas: «lo 5 de diciembre» no es un número de vuelo; «AD 214» sí.
  const m = NUMERO_VUELO.exec(texto);
  return m ? `${m[1]} ${m[2]}` : null;
}

/** «de Ciudad de México a Guadalajara», «MEX → GDL», «MEX-GDL». */
export function rutaDeTexto(texto: string | null | undefined): { origen: string; destino: string } | null {
  if (!texto) return null;
  const codigos = /\b([A-Z]{3})\s*(?:→|->|-|–|\/|a)\s*([A-Z]{3})\b/.exec(texto);
  if (codigos?.[1] && codigos[2] && (AEROPUERTOS_MX[codigos[1]] || AEROPUERTOS_MX[codigos[2]] || FUERA_DE_MX.has(normal(codigos[1])))) {
    return { origen: lugarLegible(codigos[1]), destino: lugarLegible(codigos[2]) };
  }
  const flecha = /([\p{L} .]{3,40}?)\s*(?:→|->)\s*([\p{L} .]{3,40})/u.exec(texto);
  if (flecha?.[1] && flecha[2]) return { origen: lugarLegible(flecha[1]), destino: lugarLegible(flecha[2]) };
  const palabras = /\bde(?:sde)?\s+((?:\p{Lu}[\p{L}.]*)(?:\s+(?:de\s+)?\p{Lu}[\p{L}.]*)*)\s+(?:a|hacia|hasta)\s+((?:\p{Lu}[\p{L}.]*)(?:\s+(?:de\s+)?\p{Lu}[\p{L}.]*)*)/u.exec(texto);
  if (palabras?.[1] && palabras[2]) return { origen: lugarLegible(palabras[1]), destino: lugarLegible(palabras[2]) };
  return null;
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** «5 de diciembre» → la fecha más reciente que no sea futura respecto de hoy. */
export function fechaDeTexto(texto: string | null | undefined, hoy: Fecha): Fecha | null {
  if (!texto) return null;
  const m = /\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:\s+(?:de|del)\s+(\d{4}))?/i.exec(texto);
  if (!m?.[1] || !m[2]) return null;
  const mes = MESES.indexOf(m[2].toLowerCase()) + 1;
  const dia = Number(m[1]);
  let anio = m[3] ? Number(m[3]) : Number(hoy.slice(0, 4));
  const armar = (a: number) => `${a}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  if (!m[3] && armar(anio) > hoy) anio -= 1;
  const fecha = armar(anio);
  const d = new Date(`${fecha}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.getUTCDate() !== dia ? null : fecha;
}

/** «Pase de abordar de Aero Demo, vuelo AD 214» → «Aero Demo». */
export function aerolineaDeResumen(resumen: string | null | undefined): string | null {
  const m = /(?:\bde|aerol[ií]nea)\s+((?:\p{Lu}[\p{L}]*\s?){1,3}?)(?:,|\s+vuelo|\s*$)/u.exec(resumen ?? '');
  return m?.[1] ? corto(m[1].trim(), 80) : null;
}

/** Aerolínea: la que leyó el Lector si lo leído es un pase; si no, la de la clasificación. */
function aerolineaDe(boleta: Boleta | null, pareceUnPase: boolean, clasificacion: Clasificacion | null): string | null {
  const leida = boleta?.legible ? boleta.tienda?.trim() || null : null;
  if (leida && pareceUnPase) return corto(leida, 80);
  return aerolineaDeResumen(clasificacion?.resumen) ?? (leida ? corto(leida, 80) : null);
}

/**
 * Junta lo que se sabe del vuelo. Fuentes, en orden: lo que leyó el Lector en el pase, el resumen
 * de la clasificación y el relato. Solo se toman aerolínea, número, fecha, ruta y precio: nunca
 * `folio` (clave de reservación), `observaciones` ni nombres de personas.
 */
export function datosDelPase(e: {
  boleta: Boleta | null; clasificacion: Clasificacion | null; relato: string | null; hoy: Fecha;
}): DatosPase {
  const { boleta, clasificacion, relato, hoy } = e;
  const items = boleta?.legible ? boleta.items.map(i => i.descripcion).join(' · ') : '';
  // Lo leído es un pase si trae un número de vuelo. Si no (un ticket, o el lector de prueba),
  // ni su tienda ni su total se toman como aerolínea o precio del boleto.
  const pareceUnPase = numeroDeVuelo(items) !== null;
  const fuentes = [items, clasificacion?.resumen ?? '', relato ?? ''];
  const numero = fuentes.map(numeroDeVuelo).find(n => n !== null) ?? 'Sin número';
  const ruta = fuentes.map(rutaDeTexto).find(r => r !== null) ?? { origen: 'Origen no indicado', destino: 'Destino no indicado' };
  const fecha = fechaDeTexto(relato, hoy) ?? (pareceUnPase ? boleta?.fechaCompra ?? null : null) ?? hoy;
  const precio = pareceUnPase && boleta?.total && boleta.total > 0 && boleta.moneda !== 'CLP' ? boleta.total : null;
  return {
    aerolinea: aerolineaDe(boleta, pareceUnPase, clasificacion) ?? 'La aerolínea',
    numero: corto(numero, 10),
    fecha: fecha > hoy ? hoy : fecha,
    origen: corto(ruta.origen, 60),
    destino: corto(ruta.destino, 60),
    precioBoleto: precio,
  };
}

/** La boleta que se guarda en el caso: sin clave de reservación, observaciones ni descripciones libres. */
export function boletaSinDatosPersonales(boleta: Boleta, datos: DatosPase): Boleta {
  return {
    ...boleta,
    tienda: datos.aerolinea.slice(0, 120),
    total: datos.precioBoleto,
    razonSocial: null,
    folio: null,
    observaciones: null,
    items: [{ descripcion: `Vuelo ${datos.numero} · ${datos.origen} → ${datos.destino}`, precio: datos.precioBoleto }],
  };
}
