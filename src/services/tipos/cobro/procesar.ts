// Corrida del cobro (§6): Lector de filas → detección por código → vía → plazo → carta de plantilla.
// Preferimos no detectar a reclamar un cobro legítimo: sin una selección inequívoca, se pregunta.
import {
  ErrorReclamo, Relato, type AgenteId, type AnalisisDerecho, type CanalReclamo, type Caso, type Cobro,
  type Fecha, type Hechos, type LecturaMovimientos,
} from '@/contracts';
import { diasEntre, fechaSinAnio, montoConMoneda, sumarDias } from '@/lib/fechas';
import { detectarAnomalias, resolverViaCobro, type DeteccionCobros, type MovimientoCentavos, type SenalCobro } from '@/services/cobros';
import type { CambiosCorrida, ContextoTipo, ResultadoTipo } from '../contrato';
import { canalDeRespaldo } from '../defecto/respaldos';
import { TIEMPOS } from '../defecto/tiempos';
import {
  aMovimiento, aPesos, deMovimiento, filasSaneadas, normalizarComercio, reconoceDelRelato, recortarAnomalias, relatoSaneado,
  senalDelRelato, taparDatos, textoRelato, type Reconoce,
} from './borde';
import { esDuplicado } from './carta';
import { normasDeVia, NORMAS_VIA } from './normas';
import { plazosBanco } from './plazos';

export const SIN_CANAL_BANCO: CanalReclamo = {
  tipo: 'no_encontrado', correo: null, urlFormulario: null, nombreCanal: null, fuenteUrl: null, fuenteTitulo: null,
  verificado: false, origen: 'ninguno', descartados: [],
  notas: 'Presenta la solicitud en el canal oficial de aclaraciones de tu banco (su aplicación, su sitio o una sucursal).',
};

const corto = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n - 1)}…`);

/** The reader only gets a second try if this much is left of its own window after the run's reserve. */
export const MINIMO_REINTENTO_LECTOR_MS = 10_000;

/**
 * Why a reading left no charge to claim, or null if it left at least one. Counts and the branch name only:
 * never a merchant, an amount or a date, so it can go to the logs.
 */
export function motivoSinCargos(lectura: LecturaMovimientos, filas: readonly MovimientoCentavos[]): string | null {
  const positivas = filas.filter(f => f.montoCentavos > 0).length;
  if (positivas > 0) return null;
  const negativas = filas.filter(f => f.montoCentavos < 0).length;
  const otraMoneda = lectura.movimientos.filter(m => m.moneda !== 'MXN').length;
  const rama = !lectura.legible ? 'ilegible'
    : !lectura.movimientos.length ? 'sin filas'
      : negativas > 0 ? 'montos negativos'
        : otraMoneda > 0 ? 'otra moneda'
          : 'filas descartadas';
  return `rama=${rama} · legible=${lectura.legible} · filasLector=${lectura.movimientos.length} · filasSaneadas=${filas.length}`
    + ` · positivas=${positivas} · negativas=${negativas} · otraMoneda=${otraMoneda}`;
}

/** Filas que se guardan mientras la persona elige: nunca se reclaman sin su selección (§4, «revísalo tú»). */
function candidatas(filas: readonly MovimientoCentavos[], deteccion: DeteccionCobros | null, sugeridas: readonly MovimientoCentavos[]): number[] {
  const desdeAnomalias = deteccion?.anomalias.flatMap(a => (a.tipo === 'duplicado' ? a.movimientos.slice(1) : [])) ?? [];
  const lista = [...new Set([...sugeridas.map(m => m.n), ...desdeAnomalias])].filter(n => filas.some(f => f.n === n)).slice(0, 5);
  return lista.length ? lista : [filas[0]!.n];
}

function cobroDe(filas: readonly MovimientoCentavos[], d: Pick<DeteccionCobros, 'anomalias'>, senalados: number[],
  via: Cobro['via'], viaOrigen: Cobro['viaOrigen'], hoy: Fecha, fechaCorte: Fecha | null, anioSupuesto: boolean): Cobro {
  const centavos = senalados.reduce((s, n) => s + (filas.find(f => f.n === n)?.montoCentavos ?? 0), 0);
  const base = {
    movimientos: filas.map(aMovimiento), anomalias: recortarAnomalias(d.anomalias), senalados, via, viaOrigen,
    montoReclamado: aPesos(centavos), limite: null, ...(fechaCorte ? { fechaCorte } : {}),
    ...(anioSupuesto ? { anioSupuesto: true as const } : {}),
  } satisfies Cobro;
  return { ...base, limite: plazosBanco(base, hoy)?.plazos.find(p => p.plazo === 'aclaracion')?.vence ?? null };
}

/** Filas que el relato menciona: solo suben al principio de las sugerencias; nunca quedan marcadas. */
function sugeridasDelRelato(filas: readonly MovimientoCentavos[], senal: SenalCobro | undefined): MovimientoCentavos[] {
  if (!senal) return [];
  return filas.filter(f => (senal.comercio === undefined || f.comercio === senal.comercio)
    && (senal.montoCentavos === undefined || f.montoCentavos === senal.montoCentavos));
}

const claveComercio = (filas: readonly MovimientoCentavos[], n: number) =>
  normalizarComercio(filas.find(f => f.n === n)?.comercioNormalizado ?? '');

/** Deja solo los cargos del comercio elegido primero. null si eso no deja una selección válida. */
function unSoloComercio(d: DeteccionCobros, filas: readonly MovimientoCentavos[], manual: readonly number[] | undefined, hoy: Fecha): DeteccionCobros | null {
  if (new Set(d.senalados.map(n => claveComercio(filas, n))).size <= 1) return d;
  const primero = manual?.find(n => d.senalados.includes(n)) ?? d.senalados[0]!;
  const solo = d.senalados.filter(n => claveComercio(filas, n) === claveComercio(filas, primero));
  const r = detectarAnomalias({ movimientos: filas, senalados: solo }, hoy);
  return r.deteccion && !r.deteccion.requiereSeleccion && r.deteccion.senalados.length ? r.deteccion : null;
}

export async function procesarCobro(caso: Caso, contexto: ContextoTipo): Promise<ResultadoTipo> {
  const { hoy, emitir, llamar, guardarParcial, seguir, insumos } = contexto;
  if ((caso.pais ?? 'MX') !== 'MX') throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  const inicio = (agente: AgenteId, texto: string) => emitir({ tipo: 'agente.inicio', agente, texto: corto(texto, 120) });
  const resultado = (agente: AgenteId, texto: string, datos: { etiqueta: string; valor: string }[] = []) =>
    emitir({ tipo: 'agente.resultado', agente, texto: corto(texto, 200), datos: datos.slice(0, 6) });
  const paso = (agente: AgenteId, texto: string, herramienta: 'detectar_anomalias' | 'calcular_plazo' | 'escribir' | 'ver_imagen') =>
    emitir({ tipo: 'agente.paso', agente, texto: corto(texto, 160), herramienta, enlace: null });

  // 1. Relato: escrito, respondido o transcrito. Solo ordena sugerencias y puede decir la vía; no se copia a la carta.
  // El código común ya pasa el relato escrito y la transcripción por `sanearTextoPersona` (= taparDatos) antes de
  // guardarlos, cachearlos o mandarlos a un prompt (PR #86). El módulo vuelve a sanear lo que el Escucha estructura.
  const escrito = textoRelato(caso);
  let relato = escrito ? taparDatos(escrito) : null;
  if (!relato && caso.tieneAudio && insumos.audio) {
    await inicio('escucha', 'Entendiendo lo que contaste');
    try {
      const r = relatoSaneado(Relato.parse(await llamar('escucha', TIEMPOS.escucha, a => a.escucha({ audio: insumos.audio, relatoEscrito: null, pais: 'MX' }))));
      guardarParcial({ relato: r });
      relato = r.transcripcion;
    } catch {
      const recuperada = insumos.transcripcionRecuperada();
      relato = recuperada ? taparDatos(recuperada) : null;
    }
  }
  if (caso.tieneAudio && insumos.audio) await contexto.descartarAudio();
  seguir();

  // 2. Filas: las ya leídas (la imagen se borra al terminar la primera corrida) o el Lector.
  let filas: MovimientoCentavos[];
  let fechaCorte: Fecha | null = caso.cobro?.fechaCorte ?? null;
  let anioSupuesto = caso.cobro?.anioSupuesto === true;
  if (caso.cobro) {
    filas = caso.cobro.movimientos.map(deMovimiento);
  } else {
    const imagen = insumos.imagen;
    if (!imagen) throw new ErrorReclamo('CAPTURA_SIN_MOVIMIENTOS');
    await inicio('lector', 'Leyendo tu estado de cuenta');
    await paso('lector', 'Leo solo fecha, comercio y monto. No leemos tu número de cuenta ni tu saldo.', 'ver_imagen');
    const leer = (intento: number) => llamar('lector', TIEMPOS.lector, equipo => {
      const lector = equipo.lectorMovimientos;
      if (!lector) throw new ErrorReclamo('CAPTURA_SIN_MOVIMIENTOS');
      return lector({ imagen, pais: 'MX', ...(intento > 1 ? { intento } : {}) });
    });
    let lectura = await leer(1);
    filas = lectura.legible ? filasSaneadas(lectura.movimientos, lectura.fechaCorte) : [];
    // A reading without charges used to end here with no trace. Now the branch is logged (counts only, never
    // content) and, if the run still has time for it, the reader gets one more try before giving up.
    let motivo = motivoSinCargos(lectura, filas);
    if (motivo && contexto.restante() - TIEMPOS.lector.reserva >= MINIMO_REINTENTO_LECTOR_MS) {
      console.warn(`[cobro] lectura sin cargos · intento=1 · reintento · ${motivo}`);
      seguir();
      lectura = await leer(2);
      filas = lectura.legible ? filasSaneadas(lectura.movimientos, lectura.fechaCorte) : [];
      motivo = motivoSinCargos(lectura, filas);
      if (!motivo) console.warn('[cobro] lectura sin cargos · intento=2 · recuperada');
      else console.warn(`[cobro] lectura sin cargos · intento=2 · ${motivo}`);
    } else if (motivo) {
      console.warn(`[cobro] lectura sin cargos · intento=1 · sin tiempo para reintentar · ${motivo}`);
    }
    if (motivo) throw new ErrorReclamo('CAPTURA_SIN_MOVIMIENTOS');
    anioSupuesto = lectura.anioSupuesto === true;
    fechaCorte = lectura.fechaCorte && filas.every(f => f.fecha <= lectura.fechaCorte!) && lectura.fechaCorte <= hoy ? lectura.fechaCorte : null;
    await resultado('lector', `Leí ${filas.length} movimientos`, []);
  }
  if (!filas.some(f => f.montoCentavos > 0)) throw new ErrorReclamo('CAPTURA_SIN_MOVIMIENTOS');
  seguir();

  // 3. Coordinador: detección por código con la señal del relato y la selección de la persona.
  const positivos = filas.filter(f => f.montoCentavos > 0).length;
  await inicio('coordinador', `Comparando ${positivos} cobros`);
  await paso('coordinador', 'Busco cobros repetidos, mensuales y el que me señalaste.', 'detectar_anomalias');
  // Regla estructural (revisión #80): el relato NUNCA selecciona cobros. Lo dicho solo ordena las sugerencias de
  // «Revísalo tú»; a la carta entran únicamente los cobros que la persona marca a mano (`respuestas.senalados`).
  const manual = caso.respuestas.senalados;
  const senal = senalDelRelato(relato, filas);
  const r = detectarAnomalias({ movimientos: filas, ...(manual?.length ? { senalados: manual } : {}) }, hoy);
  if (!r.deteccion && r.error.codigo === 'CAPTURA_SIN_MOVIMIENTOS') throw new ErrorReclamo('CAPTURA_SIN_MOVIMIENTOS');
  // La vía se resuelve con la respuesta de la persona o con el relato de ESTA corrida (también el recién transcrito).
  const delRelato: Reconoce | null = reconoceDelRelato(relato);
  const conocida = caso.respuestas.reconoceComercio
    ? { valor: caso.respuestas.reconoceComercio, origen: 'persona' as const }
    : delRelato ? { valor: delRelato, origen: 'relato' as const } : null;
  const viaProvisional: Pick<Cobro, 'via' | 'viaOrigen'> = { via: 'banco', viaOrigen: 'por_defecto' };
  const positivas = filas.filter(f => f.montoCentavos > 0);
  let deteccion = manual?.length && r.deteccion && !r.deteccion.requiereSeleccion && r.deteccion.senalados.length ? r.deteccion : null;
  // Una carta, un destinatario: si la selección mezcla comercios, solo entran los cargos del primero elegido.
  if (deteccion) deteccion = unSoloComercio(deteccion, filas, manual, hoy);

  if (!deteccion) {
    // «Revísalo tú»: se guardan las filas y las anomalías, sin anomalía `senalado`, y se pregunta.
    const d = { anomalias: (r.deteccion?.anomalias ?? []).filter(a => a.tipo !== 'senalado') };
    const sugeridas = [...sugeridasDelRelato(positivas, senal), ...(r.error?.movimientos ?? [])];
    const pendiente = cobroDe(positivas, d, candidatas(positivas, r.deteccion, sugeridas),
      viaProvisional.via, viaProvisional.viaOrigen, hoy, fechaCorte, anioSupuesto);
    guardarParcial({ cobro: pendiente });
    const repetidos = d.anomalias.filter(a => a.tipo === 'duplicado').length;
    await resultado('coordinador', repetidos ? `Encontré ${repetidos} posible${repetidos === 1 ? '' : 's'} repetido${repetidos === 1 ? '' : 's'}. Revísalo tú` : 'Revísalo tú: elige el cobro');
    throw new ErrorReclamo('COBRO_NO_ENCONTRADO');
  }
  const repetidos = deteccion.anomalias.filter(a => a.tipo === 'duplicado').length;
  await resultado('coordinador', repetidos ? `Encontré ${repetidos} repetido${repetidos === 1 ? '' : 's'}` : 'Encontré el cobro que señalaste', [
    { etiqueta: 'Cobros', valor: String(positivos) },
    { etiqueta: 'A reclamar', valor: montoConMoneda(aPesos(deteccion.montoReclamadoCentavos), 'MXN') },
  ]);

  // 4. Vía: la dice la persona o su relato. Si no, se pregunta con el nombre del comercio.
  if (!conocida) {
    guardarParcial({ cobro: cobroDe(deteccion.movimientos, deteccion, deteccion.senalados, viaProvisional.via, viaProvisional.viaOrigen, hoy, fechaCorte, anioSupuesto) });
    throw new ErrorReclamo('FALTA_RECONOCE_COMERCIO');
  }
  const via = resolverViaCobro({ reconoceComercio: conocida.valor, origen: conocida.origen });
  if (!via.resultado) throw new ErrorReclamo('FALTA_RECONOCE_COMERCIO');
  const cobro = cobroDe(deteccion.movimientos, deteccion, deteccion.senalados, via.resultado.via, via.resultado.viaOrigen, hoy, fechaCorte, anioSupuesto);
  guardarParcial({ cobro });
  seguir();

  // 5. Derechos: normas por vía y plazo de aclaración (R14).
  await inicio('derechos', 'Revisando tu plazo y la ley');
  const plazos = plazosBanco(cobro, hoy);
  const aclaracion = plazos?.plazos.find(p => p.plazo === 'aclaracion') ?? null;
  const fechaOperacion = cobro.movimientos.filter(m => cobro.senalados.includes(m.n)).map(m => m.fecha).sort()[0]!;
  const limite = cobro.limite ?? sumarDias(fechaOperacion, 90);
  await paso('derechos', aclaracion?.certeza === 'confirmada' ? 'Cuento 90 días naturales desde la fecha de corte.'
    : 'Sin fecha de corte: cuento 90 días desde la operación, como estimación.', 'calcular_plazo');
  await resultado('derechos', cobro.anioSupuesto
    ? `Si el cargo es de este año, aclaración con tu banco hasta el ${fechaSinAnio(limite)}`
    : `Aclaración con tu banco: hasta el ${fechaSinAnio(limite)}`);

  const comercio = cobro.movimientos.find(m => cobro.senalados.includes(m.n))!.comercio;
  const ids = NORMAS_VIA[cobro.via];
  const hechos: Hechos = {
    pais: 'MX', tienda: comercio.slice(0, 120),
    producto: cobro.via === 'banco' ? 'Cargo no reconocido' : esDuplicado(cobro) ? 'Cobro duplicado' : 'Cobro indebido',
    precio: cobro.montoReclamado, moneda: 'MXN', fechaCompra: fechaOperacion, fechaRecepcion: fechaOperacion,
    fechaRecepcionSupuesta: true, fechaFalla: null, folio: null, problema: 'otro',
    problemaDetalle: cobro.via === 'banco' ? 'Cargo que la persona no reconoce.' : 'Cobro que no corresponde a lo pactado.',
    peticion: 'devolucion_dinero', gestionesPrevias: null, ofrecidoConGarantia: null, discrepancias: [],
  };
  const derecho: AnalisisDerecho = {
    escenario: 'dentro_de_plazo', motivoFueraDeAlcance: null, normaPrincipal: ids[0]!, normasApoyo: ids.slice(1),
    fechaLimite: limite, diasRestantes: diasEntre(hoy, limite), opciones: ['devolucion_dinero'], peticionRecomendada: 'devolucion_dinero',
    explicacionSimple: via.resultado.texto.slice(0, 400),
    advertencias: [
      ...(aclaracion?.certeza === 'estimada' ? ['Estimación conservadora: sin fecha de corte contamos desde la operación; no cierra ninguna vía.'] : []),
      ...(cobro.anioSupuesto ? ['Tu estado de cuenta no muestra el año: confirma con tu banco las fechas de los cargos.'] : []),
      ...(cobro.via === 'banco' && plazos?.suspensionPago ? [plazos.suspensionPago.slice(0, 200)] : []),
    ].slice(0, 3),
    origen: 'reglas',
  };

  // 6. Detective: canal del comercio. En la vía del banco, la solicitud la presenta la persona.
  let canal: CanalReclamo = SIN_CANAL_BANCO;
  if (cobro.via === 'comercio') {
    await inicio('detective', `Buscando el canal de ${comercio}`);
    try {
      canal = await llamar('detective', TIEMPOS.detective, a => a.detective({ tienda: comercio, razonSocial: null, pais: 'MX' }));
    } catch {
      canal = canalDeRespaldo(comercio, 'MX');
    }
  }
  seguir();

  // 7. Redactor por plantilla y escalamiento: bloques por código.
  await inicio('redactor', cobro.via === 'banco' ? 'Preparando tu solicitud de aclaración' : 'Escribiendo tu carta');
  const parcial: Caso = { ...caso, cobro, hechos, derecho, normas: normasDeVia(cobro.via), canal };
  const carta = contexto.modulo.cartaDePlantilla(parcial, { hoy, version: 1, nombre: caso.persona?.nombre ?? '[Tu nombre]' });
  await paso('redactor', 'Las filas, los montos y la ley van como bloques fijos.', 'escribir');
  const cambios: CambiosCorrida = {
    pais: 'MX', cobro, hechos, derecho, normas: normasDeVia(cobro.via), canal, carta,
    revision: { aprobada: true, problemas: [], indicaciones: null },
    escalamiento: contexto.modulo.escalamiento({ ...parcial, carta }, hoy),
  };
  return { estado: 'listo_para_aprobar', cambios };
}
