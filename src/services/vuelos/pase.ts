// Del pase de abordar a los datos del vuelo (07 §4, Lector). El Lector común devuelve una Boleta;
// aquí se interpreta como pase y se descarta todo lo que pueda identificar a la persona:
// el nombre del pasajero y la clave de reservación nunca pasan a un texto guardado (EV-80).
import type { LecturaPase } from '@/agents/lectorPase';
import type { Boleta, Clasificacion, Fecha } from '@/contracts';
import { aerolineaConocida, aerolineaEnTexto, type AerolineaConocida } from './aerolineas';

export type DatosPase = {
  aerolinea: string;
  numero: string;
  /** null: ni el pase ni el relato dicen la fecha; la carta no la inventa. */
  fecha: Fecha | null;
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
/** Códigos fuera de México que se reconocen para nombrarlos; un código desconocido no se da por mexicano. */
const AEROPUERTOS_FUERA: Readonly<Record<string, string>> = {
  LAX: 'Los Ángeles', JFK: 'Nueva York', MIA: 'Miami', ORD: 'Chicago', DFW: 'Dallas', IAH: 'Houston',
  SFO: 'San Francisco', LAS: 'Las Vegas', MAD: 'Madrid', BOG: 'Bogotá', LIM: 'Lima', SCL: 'Santiago de Chile',
  GUA: 'Guatemala', SJO: 'San José', PTY: 'Panamá', HAV: 'La Habana', YYZ: 'Toronto', CDG: 'París', LHR: 'Londres',
  AMS: 'Ámsterdam', FRA: 'Fráncfort', BCN: 'Barcelona', ATL: 'Atlanta', DEN: 'Denver', PHX: 'Phoenix', SEA: 'Seattle',
};
type Lugar = { nombre: string; pais: 'MX' | 'otro' };
/** Nombres de lugar conocidos (normalizados) → nombre que se muestra y país. Solo estos se aceptan como ruta. */
const LUGARES: ReadonlyMap<string, Lugar> = new Map<string, Lugar>([
  ...Object.values(AEROPUERTOS_MX).map((n): [string, Lugar] => [normal(n), { nombre: n, pais: 'MX' }]),
  ['cdmx', { nombre: 'Ciudad de México', pais: 'MX' }],
  ...Object.values(AEROPUERTOS_FUERA).map((n): [string, Lugar] => [normal(n), { nombre: n, pais: 'otro' }]),
  ...['New York', 'London', 'Santiago'].map((n): [string, Lugar] => [normal(n), { nombre: n, pais: 'otro' }]),
]);
const NOMBRES_POR_LARGO = [...LUGARES.keys()].sort((a, b) => b.length - a.length);

function normal(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

const corto = (texto: string, max: number) => (texto.length <= max ? texto : texto.slice(0, max).trimEnd());

export const ORIGEN_NO_INDICADO = 'Origen no indicado';
export const DESTINO_NO_INDICADO = 'Destino no indicado';

/**
 * Un lugar reconocido dentro de un fragmento de texto: un código IATA de la tabla o un nombre conocido
 * al principio (`al: 'inicio'`) o al final (`al: 'fin'`) del fragmento. Lo demás se descarta: un texto
 * libre nunca pasa a ser un aeropuerto (EV-80: «Guadalajara Pasajera Mariana» → «Guadalajara»).
 */
export function lugarConocido(fragmento: string, al: 'inicio' | 'fin' | 'todo' = 'todo'): { nombre: string; pais: 'MX' | 'otro' } | null {
  const codigo = fragmento.trim().toUpperCase();
  if (AEROPUERTOS_MX[codigo]) return { nombre: AEROPUERTOS_MX[codigo], pais: 'MX' };
  if (AEROPUERTOS_FUERA[codigo]) return { nombre: AEROPUERTOS_FUERA[codigo], pais: 'otro' };
  const n = normal(fragmento).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const nombre of NOMBRES_POR_LARGO) {
    const coincide = al === 'inicio' ? n === nombre || n.startsWith(`${nombre} `)
      : al === 'fin' ? n === nombre || n.endsWith(` ${nombre}`)
        : n === nombre;
    if (coincide) return LUGARES.get(nombre)!;
  }
  return null;
}

/** Nombre que se muestra para un código IATA o una ciudad conocida; null si no se reconoce. */
export function lugarLegible(texto: string): string | null {
  return lugarConocido(texto)?.nombre ?? null;
}

/** 'MX' si el lugar es de México, 'otro' si consta que no, null si no se sabe. */
export function paisDeLugar(texto: string): 'MX' | 'otro' | null {
  return lugarConocido(texto)?.pais ?? null;
}

/** Nacional solo si los dos extremos constan en México (un lugar desconocido no se da por mexicano). */
export function rutaNacional(origen: string, destino: string): boolean {
  return paisDeLugar(origen) === 'MX' && paisDeLugar(destino) === 'MX';
}

/** 'nacional', 'internacional' (un extremo consta fuera) o 'sin_confirmar' (falta o no se reconoce). */
export function alcanceRuta(origen: string, destino: string): 'nacional' | 'internacional' | 'sin_confirmar' {
  if (paisDeLugar(origen) === 'otro' || paisDeLugar(destino) === 'otro') return 'internacional';
  return rutaNacional(origen, destino) ? 'nacional' : 'sin_confirmar';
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
  // Cada extremo tiene que ser un lugar reconocido; si no, ese extremo queda «no indicado».
  const armar = (o: string | null | undefined, d: string | null | undefined) => (o || d
    ? { origen: o ?? ORIGEN_NO_INDICADO, destino: d ?? DESTINO_NO_INDICADO } : null);
  const codigos = /\b([A-Z]{3})\s*(?:→|->|-|–|\/|a)\s*([A-Z]{3})\b/.exec(texto);
  if (codigos?.[1] && codigos[2]) {
    const r = armar(lugarConocido(codigos[1])?.nombre, lugarConocido(codigos[2])?.nombre);
    if (r) return r;
  }
  const flecha = /([\p{L} .]{3,40}?)\s*(?:→|->)\s*([\p{L} .]{3,40})/u.exec(texto);
  if (flecha?.[1] && flecha[2]) {
    const r = armar(lugarConocido(flecha[1], 'fin')?.nombre, lugarConocido(flecha[2], 'inicio')?.nombre);
    if (r) return r;
  }
  const palabras = /\bde(?:sde)?\s+((?:\p{Lu}[\p{L}.]*)(?:\s+(?:de\s+)?\p{Lu}[\p{L}.]*)*)\s+(?:a|hacia|hasta)\s+((?:\p{Lu}[\p{L}.]*)(?:\s+(?:de\s+)?\p{Lu}[\p{L}.]*)*)/u.exec(texto);
  if (palabras?.[1] && palabras[2]) return armar(lugarConocido(palabras[1], 'inicio')?.nombre, lugarConocido(palabras[2], 'inicio')?.nombre);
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

/** Sin pase reconocido no hay aerolínea: el módulo se detiene y pide una foto del pase (nunca escribe a una tienda). */
export const AEROLINEA_NO_RECONOCIDA = 'La aerolínea';

/**
 * Evidencia positiva de que lo leído es un pase de abordar (PR #89): una aerolínea de la lista de canales,
 * un número de vuelo con el prefijo de esa aerolínea y origen y destino reconocidos. Un código de producto
 * con forma de vuelo dentro de un ticket («TV 55», «LG 55», «HP 214») nunca basta.
 */
export function paseLeido(boleta: Boleta | null): { aerolinea: AerolineaConocida; numero: string; origen: string; destino: string } | null {
  // El Lector común marca legible: false cuando la imagen «no es un comprobante de compra» (un pase no lo es),
  // así que no se exige `legible`: se exige la evidencia completa. Las observaciones solo se leen aquí; nunca se guardan.
  if (!boleta) return null;
  const aerolinea = aerolineaConocida(boleta.tienda) ?? aerolineaConocida(boleta.razonSocial);
  if (!aerolinea) return null;
  const texto = [...boleta.items.map(i => i.descripcion), boleta.observaciones ?? ''].join(' · ');
  const numero = numerosDeVuelo(texto).find(n => n.startsWith(`${aerolinea.codigo} `));
  const ruta = rutaCompleta(texto);
  return numero && ruta ? { aerolinea, numero, origen: ruta.origen, destino: ruta.destino } : null;
}

/**
 * La lectura del Lector de pase en la forma que evalúa `paseLeido`: la misma regla de evidencia para los dos
 * lectores. Si el modelo dice que no es un pase, no aporta aerolínea ni vuelo.
 */
export function boletaDeLecturaPase(l: LecturaPase): Boleta {
  const tramo = l.esPase ? [l.numeroVuelo ? `Vuelo ${l.numeroVuelo.toUpperCase()}` : '', l.origen && l.destino ? `${l.origen} → ${l.destino}` : '']
    .filter(Boolean).join(' · ') : '';
  return {
    legible: l.esPase, tienda: l.esPase ? l.aerolinea : null, razonSocial: null,
    fechaCompra: l.esPase ? l.fecha : null, fechaEntrega: null, folio: null, moneda: null, total: null,
    items: tramo ? [{ descripcion: tramo.slice(0, 160), precio: null }] : [],
    mencionaGarantia: false, paisDetectado: 'MX', confianza: l.esPase ? 'alta' : 'baja', observaciones: null,
  };
}

/** Todos los números con forma de vuelo de un texto («AD214», «AD 214», «AD-214»). */
function numerosDeVuelo(texto: string): string[] {
  return [...texto.matchAll(new RegExp(NUMERO_VUELO.source, 'g'))].map(m => `${m[1]} ${m[2]}`);
}

/**
 * Origen y destino reconocidos los dos: por las formas de `rutaDeTexto` o, si la lectura los trae por separado
 * («Ciudad de México (MEX)» … «Guadalajara (GDL)»), por los dos primeros códigos IATA conocidos y distintos.
 */
function rutaCompleta(texto: string): { origen: string; destino: string } | null {
  const r = rutaDeTexto(texto);
  if (r && r.origen !== ORIGEN_NO_INDICADO && r.destino !== DESTINO_NO_INDICADO) return r;
  const codigos = [...new Set([...texto.matchAll(/\b[A-Z]{3}\b/g)].map(m => m[0]).filter(c => lugarConocido(c) !== null))];
  return codigos.length >= 2 ? { origen: lugarConocido(codigos[0]!)!.nombre, destino: lugarConocido(codigos[1]!)!.nombre } : null;
}

/** Aerolínea de una clasificación pase_abordar, solo si está en la lista de canales. */
function aerolineaClasificada(clasificacion: Clasificacion | null): AerolineaConocida | null {
  // La redacción del resumen varía con la IA real («Pase de abordar AERO DEMO AD214 MEX-GDL»): se busca la aerolínea
  // de la lista como palabras completas, normalizadas. Solo con una clasificación pase_abordar.
  if (clasificacion?.tipo !== 'pase_abordar') return null;
  return aerolineaEnTexto(clasificacion.resumen);
}

/**
 * Junta lo que se sabe del vuelo. La aerolínea sale del pase leído con evidencia o de una clasificación
 * pase_abordar, y siempre es una de la lista de canales: nunca la tienda de un ticket. Fecha, precio y número
 * del documento solo se toman de un pase leído con evidencia. Nunca `folio` (clave de reservación),
 * `observaciones` ni nombres de personas.
 */
export function datosDelPase(e: {
  boleta: Boleta | null; clasificacion: Clasificacion | null; relato: string | null; hoy: Fecha;
  /** RespuestasDatos.fechaVuelo (PR #83): la que la persona confirma manda sobre lo leído. */
  fechaRespondida?: Fecha | null;
}): DatosPase {
  const { boleta, clasificacion, relato, hoy } = e;
  const pase = paseLeido(boleta);
  const resumen = clasificacion?.tipo === 'pase_abordar' ? clasificacion.resumen : '';
  const fuentes = [resumen, relato ?? ''];
  const numero = pase?.numero ?? fuentes.map(numeroDeVuelo).find(n => n !== null) ?? 'Sin número';
  const ruta = pase ?? fuentes.map(rutaDeTexto).find(r => r !== null) ?? { origen: ORIGEN_NO_INDICADO, destino: DESTINO_NO_INDICADO };
  // La fecha del documento manda sobre la del relato; una fecha futura no es la de un vuelo que ya falló.
  const delPase = pase && boleta?.fechaCompra && boleta.fechaCompra <= hoy ? boleta.fechaCompra : null;
  const respondida = e.fechaRespondida && e.fechaRespondida <= hoy ? e.fechaRespondida : null;
  const fecha = respondida ?? delPase ?? fechaDeTexto(relato, hoy);
  const precio = pase && boleta?.total && boleta.total > 0 && boleta.moneda !== 'CLP' ? boleta.total : null;
  return {
    aerolinea: (pase?.aerolinea ?? aerolineaClasificada(clasificacion))?.nombre ?? AEROLINEA_NO_RECONOCIDA,
    numero: corto(numero, 10),
    fecha,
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

/** Señales que no identifican a nadie: moneda, marca de demostración, tipo de documento y fechas. Lo demás se descarta. */
const SENAL_SEGURA = /^(?:Moneda [A-Z]{3}|Documento de demostración|Pase de abordar|\d{1,2} de [a-z]+(?: de \d{4})?)$/u;

/**
 * EV-80, único punto de limpieza de la clasificación: el resumen se rehace solo con aerolínea y número de vuelo
 * (o solo el número si aún no se leyó el pase) y las señales se filtran por una lista de formas seguras.
 * El texto libre del clasificador (nombre del pasajero, clave de reservación) nunca se conserva.
 */
export function clasificacionSinDatosPersonales(c: Clasificacion, pase?: Pick<DatosPase, 'aerolinea' | 'numero'>): Clasificacion {
  const numero = pase?.numero ?? numeroDeVuelo(c.resumen);
  const resumen = pase ? `Pase de abordar de ${pase.aerolinea}, vuelo ${pase.numero}` : numero ? `Pase de abordar, vuelo ${numero}` : 'Pase de abordar';
  return { ...c, resumen: corto(resumen, 120), senales: c.senales.filter(s => SENAL_SEGURA.test(s)) };
}
