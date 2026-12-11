import { z } from 'zod';
import {
  Boleta, Carta, CorridaObsoleta, ErrorAgente, Hechos, Relato, RevisionCarta, mensajeError,
  type AgenteId, type AnalisisDerecho, type CanalReclamo, type Caso, type CodigoError,
  type Contexto, type Norma, type NormaVista, type Pais,
  type Peticion, type Problema, type ProblemaCarta,
} from '@/contracts';
import { analisisPorReglas, buscarTienda, normasPorId } from '@/legal';
import { fechaCorta, fechaLarga, fechaSinAnio, monto, montoConMoneda } from '@/lib/fechas';
import { PAISES, monedaDe } from '@/lib/paises';
import { armarCarta } from './bloques';
import { cruce as cruceEnCodigo } from './cruce';
import { TIEMPOS } from '@/orchestrator/tiempos';
import type { ContextoTipo, ResultadoTipo } from '../contrato';
import { NOTA_CITA_BUSQUEDA, canalDeRespaldo, comprobarAnalisis, comprobarCanal, dominioDe, lecturaDeLaFuente, relatoMinimo } from './respaldos';


const PROBLEMA_TEXTO: Readonly<Record<Problema, string>> = {
  no_funciona: 'no funciona',
  falla_intermitente: 'falla a ratos',
  llego_danado: 'llegó dañado',
  distinto_a_lo_ofrecido: 'distinto a lo ofrecido',
  incompleto: 'llegó incompleto',
  otro: 'tiene una falla',
};
const PETICION_CORTA: Readonly<Record<Peticion, string>> = {
  cambio: 'cambio',
  devolucion_dinero: 'devolución del dinero',
  reparacion: 'reparación',
};
const SIGLA_LEY: Readonly<Record<Pais, string>> = { MX: 'LFPC', CL: 'Ley 19.496' };
const TIPO_PROBLEMA: Readonly<Record<ProblemaCarta['tipo'], string>> = {
  tono: 'Tono',
  acusacion: 'Acusación',
  amenaza: 'Amenaza',
  dato_incorrecto: 'Dato incorrecto',
  dato_contradictorio: 'Dato que no coincide',
  cita_no_respaldada: 'Cita sin respaldo',
  peticion_confusa: 'Petición poco clara',
  largo: 'Largo',
  dato_personal_de_mas: 'Dato personal',
};

// Lo único que el orquestador toma de la carta del Redactor: el resto lo arma el código.
const ParrafosRedactor = z.object({
  asunto: z.string().trim().min(1).max(120),
  parrafoFalla: z.string().trim().min(1).max(500),
  parrafoPeticion: z.string().trim().min(1).max(400),
});

const corto = (texto: string, max: number) => (texto.length <= max ? texto : `${texto.slice(0, max - 1).trimEnd()}…`);
const dato = (etiqueta: string, valor: string) => ({ etiqueta: corto(etiqueta, 40), valor: corto(valor, 160) });

function numerosDeArticulo(normas: readonly Norma[]): string[] {
  return normas.map(n => n.articulo.replace(/^art[íi]culo\s+/i, ''));
}

function enLista(partes: string[], conjuncion: string): string {
  if (partes.length <= 1) return partes[0] ?? '';
  return `${partes.slice(0, -1).join(', ')} ${conjuncion} ${partes[partes.length - 1]}`;
}

function fatal(codigo: CodigoError, agente: AgenteId, causa?: unknown): ErrorAgente {
  return new ErrorAgente(codigo, { seRecupera: false, agente, causa });
}

const esFatal = (e: unknown): e is ErrorAgente => e instanceof ErrorAgente && !e.seRecupera;


export async function procesarDefecto(caso: Caso, contexto: ContextoTipo): Promise<ResultadoTipo> {
  const { deps, hoy, seguir, restante, guardarParcial, llamar, emitir, agentes } = contexto;
  const casoId = caso.id;
  const runId = caso.runId ?? '';
  const paisInicial = caso.pais ?? caso.boleta?.paisDetectado ?? 'MX';
  let pais = paisInicial;
  const comprobante = PAISES[paisInicial].comprobante;
    const inicio = (agente: AgenteId, texto: string) => emitir({ tipo: 'agente.inicio', agente, texto: corto(texto, 120) });
    const paso = (agente: AgenteId, texto: string, herramienta: 'escribir' | 'validar') =>
      emitir({ tipo: 'agente.paso', agente, texto: corto(texto, 160), herramienta, enlace: null });
    const resultado = (agente: AgenteId, texto: string, datos: { etiqueta: string; valor: string }[] = []) =>
      emitir({ tipo: 'agente.resultado', agente, texto: corto(texto, 200), datos: datos.slice(0, 6) });
    const mensaje = (de: AgenteId, para: AgenteId, texto: string) =>
      emitir({ tipo: 'agente.mensaje', de, para, texto: corto(texto, 240) });
    const aviso = (agente: AgenteId, texto: string, seRecupera: boolean) =>
      emitir({ tipo: 'agente.error', agente, texto: corto(texto, 200), seRecupera });

      // --- 1. Escucha ∥ Lector -------------------------------------------------------------
      const imagen = await deps.casos.leerBoleta(casoId);
      seguir();
      if (!imagen) throw fatal('BOLETA_ILEGIBLE', 'lector');
      const audio = caso.tieneAudio ? await deps.casos.leerAudio(casoId) : null;
      seguir();
      const relatoEscrito = caso.relatoEscrito?.trim() || null;
      if (!audio && (relatoEscrito === null || relatoEscrito.length < 15)) throw fatal('RELATO_VACIO', 'escucha');

      await inicio('lector', comprobante === 'boleta' ? 'Leyendo tu boleta' : 'Leyendo tu ticket');
      await inicio('escucha', 'Entendiendo lo que contaste');

      const leyendo = llamar('lector', TIEMPOS.lector, c => agentes.lector({ imagen, pais: paisInicial }, c)).then(async (salida) => {
        const b = Boleta.parse(salida);
        if (!b.legible || !b.tienda?.trim()) throw fatal('BOLETA_ILEGIBLE', 'lector');
        await resultado('lector', comprobante === 'boleta' ? 'Boleta leída' : 'Ticket leído', [
          dato('Tienda', b.tienda),
          ...(b.fechaCompra ? [dato('Fecha', fechaCorta(b.fechaCompra))] : []),
          ...(b.total !== null ? [dato('Total', montoConMoneda(b.total, b.moneda ?? monedaDe(paisInicial)))] : []),
        ]);
        return b;
      });
      // Lo que devuelve la transcripción se guarda aquí en cuanto llega: si después el modelo falla o
      // vence el tope, el relato mínimo conserva lo que la persona dijo (el audio ya no estará).
      let transcrito: string | null = null;
      const conTranscripcion = (c: Contexto): Contexto => ({
        ...c,
        deps: {
          ...c.deps,
          transcripcion: {
            transcribir: async (archivo, signal) => {
              const texto = await c.deps.transcripcion.transcribir(archivo, signal);
              if (!c.signal.aborted) transcrito = texto;
              return texto;
            },
          },
        },
      });
      const escuchando = llamar('escucha', TIEMPOS.escucha, c => agentes.escucha({ audio, relatoEscrito, pais: paisInicial }, conTranscripcion(c))).then(async (salida) => {
        const r = Relato.parse(salida);
        await resultado('escucha', 'Entendí tu problema', [
          dato('Problema', PROBLEMA_TEXTO[r.problema]),
          dato('Pides', r.peticion ? PETICION_CORTA[r.peticion] : 'no lo dijiste'),
        ]);
        return r;
      });
      const [rLector, rEscucha] = await Promise.allSettled([leyendo, escuchando]);
      seguir();
      // El audio se transcribe y se descarta, haya salido bien o mal. `borrarAudio` no lleva runId:
      // justo antes se comprueba que esta corrida siga siendo la vigente, para no borrar el audio de otra.
      if (caso.tieneAudio) {
        const actual = await deps.casos.leer(casoId);
        seguir();
        if (!actual || actual.runId !== runId || actual.estado !== 'procesando') throw new CorridaObsoleta(casoId, runId);
        await deps.casos.borrarAudio(casoId).catch(() => {});
        seguir();
      }

      if (rLector.status === 'rejected') {
        const error = esFatal(rLector.reason) ? rLector.reason : fatal('BOLETA_ILEGIBLE', 'lector', rLector.reason);
        await aviso('lector', mensajeError(error.codigo, paisInicial), false);
        throw error;
      }
      const boleta = rLector.value;
      guardarParcial({ boleta: boleta });

      let relato: Relato;
      if (rEscucha.status === 'fulfilled') {
        relato = rEscucha.value;
      } else if (esFatal(rEscucha.reason)) {
        await aviso('escucha', mensajeError(rEscucha.reason.codigo, paisInicial), false);
        throw rEscucha.reason;
      } else {
        relato = relatoMinimo(relatoEscrito ?? transcrito);
        await aviso('escucha', `No pude ordenar tu relato. Sigo con los datos de tu ${comprobante}.`, true);
      }
      guardarParcial({ relato: relato });

      // --- 2. Cruce → Hechos ---------------------------------------------------------------
      let hechos: Hechos;
      try {
        hechos = Hechos.parse(await llamar('cruce', TIEMPOS.cruce, c => (agentes.cruce ?? cruceEnCodigo)({ relato, boleta, pais: paisInicial }, c)));
      } catch (e) {
        const error = esFatal(e) ? e : fatal('ERROR_INTERNO', 'coordinador', e);
        await aviso(error.agente ?? 'coordinador', mensajeError(error.codigo, paisInicial), false);
        throw error;
      }
      guardarParcial({ hechos: hechos });
      guardarParcial({ pais: hechos.pais });
      pais = hechos.pais;

      await mensaje('coordinador', 'derechos', [
        `Producto: ${corto(hechos.producto, 70)}.`,
        ...(hechos.precio !== null ? [`Precio: ${monto(hechos.precio, hechos.moneda)}.`] : []),
        `Compra: ${fechaSinAnio(hechos.fechaCompra)} en ${corto(hechos.tienda, 40)}.`,
        hechos.fechaRecepcionSupuesta ? 'Recepción: no se sabe; cuenta desde la compra.' : `Recepción: ${fechaSinAnio(hechos.fechaRecepcion)}.`,
      ].join(' '));
      await mensaje('coordinador', 'detective', `Necesito el canal oficial de reclamos de ${corto(hechos.tienda, 80)}.`);

      // --- 3. Derechos ∥ Detective ---------------------------------------------------------
      await inicio('derechos', 'Revisando qué dice la ley');
      await inicio('detective', 'Buscando dónde reclamar');

      const analizando = (async (): Promise<AnalisisDerecho> => {
        let derecho: AnalisisDerecho;
        try {
          const propuesto = await llamar('derechos', TIEMPOS.derechos, c => agentes.derechos({ hechos }, c));
          const comprobado = comprobarAnalisis(propuesto, hechos, hoy);
          if (!comprobado) throw new Error('El análisis no pasó las comprobaciones de código');
          derecho = comprobado;
        } catch {
          await aviso('derechos', 'No pude terminar el análisis. Uso las reglas fijas.', true);
          derecho = analisisPorReglas(hechos, hoy);
        }
        const normasDelAnalisis = normasPorId([derecho.normaPrincipal, ...derecho.normasApoyo].filter(id => id !== null));
        const numeros = numerosDeArticulo(normasDelAnalisis);
        const datos = [
          ...(numeros.length > 0 ? [dato('Norma', `${numeros.length === 1 ? 'art.' : 'arts.'} ${enLista(numeros, 'y')} ${SIGLA_LEY[hechos.pais]}`)] : []),
          ...(derecho.fechaLimite ? [dato('Límite', fechaCorta(derecho.fechaLimite))] : []),
          ...(derecho.diasRestantes !== null ? [dato('Quedan', `${derecho.diasRestantes} días`)] : []),
          ...(derecho.origen === 'reglas' ? [dato('Análisis', 'con reglas fijas')] : []),
        ];
        const texto = derecho.escenario === 'dentro_de_plazo' ? 'Estás dentro del plazo'
          : derecho.escenario === 'revisar_garantia' ? 'Hay que revisar tu garantía'
            : 'Tu caso es distinto a los que conocemos';
        await resultado('derechos', texto, datos);
        return derecho;
      })();

      const buscando = (async (): Promise<CanalReclamo> => {
        let canal: CanalReclamo;
        try {
          canal = comprobarCanal(await llamar('detective', TIEMPOS.detective, c => agentes.detective({ tienda: hechos.tienda, razonSocial: boleta.razonSocial, pais: hechos.pais }, c)), hechos.tienda, hechos.pais);
        } catch {
          canal = canalDeRespaldo(hechos.tienda, hechos.pais);
          await aviso('detective', canal.origen === 'directorio' ? 'La búsqueda no terminó. Uso nuestro directorio.' : 'La búsqueda no terminó.', true);
        }
        if (canal.tipo === 'no_encontrado') {
          await resultado('detective', 'No encontré un canal oficial', [dato('Qué sigue', 'Te dejamos la carta lista para llevarla')]);
        } else {
          const verificadoEl = buscarTienda(hechos.tienda, hechos.pais)?.respaldo?.verificadoEl;
          // El resultado cuenta la decisión completa: qué pasó con el sitio oficial y qué canal se usa.
          const verificamos = verificadoEl ? `que verificamos el ${fechaSinAnio(verificadoEl)}` : 'de nuestro directorio';
          const lectura = lecturaDeLaFuente(canal, hechos.tienda, hechos.pais);
          // Tres finales: confirmado al leer la página, confirmado en un resultado de la búsqueda, o directorio.
          const decision = canal.origen !== 'directorio'
            ? (canal.tipo === 'formulario' ? 'Encontré el formulario en una página oficial'
              : canal.notas === NOTA_CITA_BUSQUEDA ? 'Confirmé el correo en un resultado de la búsqueda en el sitio oficial'
                : 'Confirmé el correo al leer la página oficial')
            : lectura === 'no_abrio' ? `La página oficial no se dejó leer; usé el canal ${verificamos}`
              : lectura === 'sin_dato' ? `La página oficial no muestra el correo en su texto; usé el canal ${verificamos}`
                : canal.descartados.length > 0 ? `No pude confirmar el canal en el sitio oficial; usé el ${verificamos}`
                  : 'Usé el canal de nuestro directorio';
          await resultado('detective', decision, [
            canal.tipo === 'correo' ? dato('Correo', canal.correo ?? '') : dato('Formulario', dominioDe(canal.urlFormulario) ?? ''),
            canal.origen === 'directorio'
              ? dato('Fuente', `nuestro directorio${verificadoEl ? `, verificado el ${fechaLarga(verificadoEl)}` : ''}`)
              : dato('Fuente', dominioDe(canal.fuenteUrl) ?? ''),
          ]);
        }
        return canal;
      })();

      const [derecho, canal] = await Promise.all([analizando, buscando]);
      const normas = normasPorId([derecho.normaPrincipal, ...derecho.normasApoyo].filter(id => id !== null));
      const numeros = numerosDeArticulo(normas);
      const cita = numeros.length === 0 ? 'No cites ninguna norma.' : `Cita ${numeros.length === 1 ? 'el artículo' : 'los artículos'} ${enLista(numeros, 'y')}.`;
      await mensaje('derechos', 'redactor',
        derecho.escenario === 'dentro_de_plazo' ? `Puede pedir ${enLista(derecho.opciones.map(o => PETICION_CORTA[o]), 'o')}. ${cita}`
          : derecho.escenario === 'revisar_garantia' ? `Pide que hagan efectiva la garantía. ${cita}`
            : `Pide una solución. ${cita}`);

      // --- 4. Redactor y Revisor -----------------------------------------------------------
      const nombre = (caso.persona?.nombre ?? '[Tu nombre]');
      const destinatario = canal.nombreCanal;
      let revisoElModelo = false;

      async function redactar(version: number, correccion: RevisionCarta | null, tiempos: { tope: number; reserva: number }): Promise<Carta | null> {
        try {
          const salida = await llamar(`redactor v${version}`, tiempos, c => agentes.redactor({ hechos, derecho, normas, nombre, version, correccion }, c));
          const libre = ParrafosRedactor.parse(salida);
          // Los datos de la compra y lo que dispone la ley los arma el código, no el agente.
          return Carta.parse(armarCarta({ hechos, normas, ...libre, version, fecha: hoy, origen: 'redactor', destinatario }));
        } catch {
          return null;
        }
      }

      /** Primero los validadores de código; solo si pasan, la revisión de tono del agente. */
      async function revisar(carta: Carta, conModelo: boolean): Promise<RevisionCarta> {
        await paso('revisor', `Comparando monto, fecha y citas con tu ${comprobante} y la ley`, 'validar');
        const problemas: ProblemaCarta[] = contexto.modulo.validarCarta({ ...caso, hechos, derecho, carta }, hoy);
        let indicaciones: string | null = null;
        revisoElModelo = false;
        if (problemas.length === 0 && conModelo) {
          try {
            const r = RevisionCarta.parse(await llamar('revisor', TIEMPOS.revisor, c => agentes.revisor({ carta, hechos, normas }, c)));
            revisoElModelo = true;
            problemas.push(...r.problemas.map(p => ({ ...p, origen: 'revisor' as const })));
            indicaciones = r.indicaciones;
            if (!r.aprobada && problemas.length === 0) {
              problemas.push({ tipo: 'tono', detalle: corto(r.indicaciones ?? 'El revisor pidió cambios en la carta.', 240), fragmento: null, origen: 'revisor' });
            }
          } catch {
            await aviso('revisor', 'No pude revisar el tono. Los datos y las citas sí quedaron comprobados.', true);
          }
        }
        const lista = problemas.slice(0, 8);
        if (lista.length === 0) return { aprobada: true, problemas: [], indicaciones: null };
        return { aprobada: false, problemas: lista, indicaciones: corto(indicaciones ?? lista.map(p => p.detalle).join(' '), 500) };
      }

      const devuelta = (revision: RevisionCarta) =>
        resultado('revisor', 'Carta devuelta para corregir', revision.problemas.slice(0, 4).map(p => dato(TIPO_PROBLEMA[p.tipo], p.detalle)));

      await inicio('redactor', 'Escribiendo tu carta');
      let carta = await redactar(1, null, TIEMPOS.redactor);
      let revision: RevisionCarta | null = null;
      let revisorIniciado = false;
      let correccionFallida = false;

      if (carta) {
        await resultado('redactor', 'Carta lista');
        await inicio('revisor', 'Revisando el tono y los datos');
        revisorIniciado = true;
        revision = await revisar(carta, true);
        // Máximo una devolución, y solo si cabe en el presupuesto.
        if (!revision.aprobada && restante() >= TIEMPOS.minimoParaCorregir) {
          await devuelta(revision);
          await mensaje('revisor', 'redactor', revision.indicaciones ?? 'Corrige la carta.');
          await paso('redactor', 'Corrigiendo la carta', 'escribir');
          const corregida = await redactar(2, revision, TIEMPOS.correccion);
          if (corregida) {
            carta = corregida;
            await resultado('redactor', 'Carta corregida');
            revision = await revisar(carta, true);
          } else {
            correccionFallida = true;
            await aviso('redactor', 'No pude corregir la carta. Uso la carta estándar.', true);
          }
        }
      } else {
        await aviso('redactor', 'No pude escribir la carta. Uso la carta estándar.', true);
      }

      if (!carta || !revision?.aprobada) {
        // Carta estándar: pasa por los mismos validadores. Si no pasa, no se envía nada.
        if (carta && revision && !revision.aprobada && !correccionFallida) {
          await devuelta(revision);
          await mensaje('revisor', 'redactor', 'La carta no quedó en condiciones de enviarse. Usa la carta estándar.');
        }
        await paso('redactor', 'Usando la carta estándar', 'escribir');
        const version = (carta?.version ?? 0) + 1;
        let estandar: Carta;
        try {
          const base = contexto.modulo.cartaDePlantilla({ ...caso, hechos, derecho }, { nombre, version, hoy });
          // El destinatario no forma parte del texto validado: se usa el canal que encontró el Detective.
          estandar = Carta.parse({ ...base, destinatario: destinatario ?? base.destinatario });
        } catch (e) {
          await aviso('redactor', mensajeError('CARTA_NO_VALIDA', pais), false);
          throw fatal('CARTA_NO_VALIDA', 'redactor', e);
        }
        carta = estandar;
        await resultado('redactor', 'Carta estándar lista', [dato('Carta', 'estándar')]);
        if (!revisorIniciado) await inicio('revisor', 'Revisando el tono y los datos');
        revision = await revisar(carta, false);
        if (!revision.aprobada) {
          await aviso('revisor', mensajeError('CARTA_NO_VALIDA', pais), false);
          throw fatal('CARTA_NO_VALIDA', 'revisor');
        }
      }

      await resultado('revisor', 'Carta aprobada', [
        dato('Tono', revisoElModelo ? 'respetuoso' : 'revisado con reglas fijas'),
        dato('Datos', `coinciden con ${comprobante === 'boleta' ? 'la boleta' : 'el ticket'}`),
        dato('Citas', normas.length > 0 ? 'verificadas' : 'sin citas'),
        ...(carta.origen === 'plantilla' ? [dato('Carta', 'estándar')] : []),
      ]);

      // --- 5. Escalamiento y resultado -----------------------------------------------------
      const escalamiento = contexto.modulo.escalamiento({ ...caso, hechos, derecho }, hoy);
      const normasVista: NormaVista[] = normas.map(n => ({ id: n.id, cita: n.cita, resumen: n.resumen, fuenteUrl: n.fuenteUrl }));
      return { estado: 'listo_para_aprobar', cambios: { pais: hechos.pais, relato, boleta, hechos, derecho, normas: normasVista, canal, carta, revision, escalamiento } };
}
