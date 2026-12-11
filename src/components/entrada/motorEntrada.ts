// Motor de la entrada única: qué muestra la pantalla y cuándo «parte solo».
// Código puro (sin React ni navegador) para probarlo con vitest.
// Fuentes: docs/spec/v2/01-flujo.md §2 y docs/spec/v2/10-cambios-de-revision.md R18, que manda.
import { RELATO_MIN, type Clasificacion, type Pais, type TipoDocumento } from '@/contracts';

/** Confianza mínima para aceptar la clasificación sin preguntar (R18). */
export const CONFIANZA_MINIMA = 0.7;

/** Segundos de la cuenta antes de iniciar. */
export const SEGUNDOS_CUENTA = 3;

/** Un tipo que la persona puede elegir a mano. */
export type TipoElegible = Exclude<TipoDocumento, 'otro'>;

export const TIPOS_ELEGIBLES: readonly TipoElegible[] = ['boleta', 'suscripcion', 'pase_abordar', 'estado_cuenta'];

/** Banderas y países con que el servidor pinta la página. */
export type ConfigEntrada = {
  suscripciones: boolean;
  plazos: boolean;
  vuelos: boolean;
  cobros: boolean;
  paisesHabilitados: readonly Pais[];
};

export type FotoEntrada =
  | { fase: 'vacia' }
  | { fase: 'subiendo'; turno: number }
  | { fase: 'leida'; turno: number; entradaId: string; clasificacion: Clasificacion }
  | { fase: 'error'; turno: number; mensaje: string };

/**
 * Disparo de «parte solo».
 * - `esperando`: la nota terminó, pero falta la clasificación. La barra dice «Leyendo tu foto…».
 * - `cuenta`: corre la cuenta de 3 s con «Deshacer».
 */
export type Disparo = 'ninguno' | 'esperando' | 'cuenta';

export type EstadoEntrada = {
  foto: FotoEntrada;
  tipoElegido: TipoElegible | null;
  /** La persona abrió «¿Qué es esta foto?» con «No es eso». */
  preguntando: boolean;
  /** Eligió «Ninguna de estas»: documento no reconocido. */
  noReconocido: boolean;
  /** Dijo que compró en México aunque la foto parezca de otro país. */
  paisCorregido: boolean;
  tieneNota: boolean;
  relatoEscrito: string;
  disparo: Disparo;
  /**
   * La persona tocó «Deshacer» con esta foto. Ninguna clasificación que llegue después dispara
   * nada: solo se borra con otra foto o con un acto explícito (grabar otra nota, elegir el tipo,
   * tocar el botón de iniciar).
   */
  cancelado: boolean;
  iniciando: boolean;
};

export const ENTRADA_INICIAL: EstadoEntrada = {
  foto: { fase: 'vacia' },
  tipoElegido: null,
  preguntando: false,
  noReconocido: false,
  paisCorregido: false,
  tieneNota: false,
  relatoEscrito: '',
  disparo: 'ninguno',
  cancelado: false,
  iniciando: false,
};

export type AccionEntrada =
  | { tipo: 'foto_elegida'; turno: number }
  | { tipo: 'foto_leida'; turno: number; entradaId: string; clasificacion: Clasificacion }
  | { tipo: 'foto_fallo'; turno: number; mensaje: string }
  | { tipo: 'foto_vencida'; mensaje: string }
  | { tipo: 'subir_otra' }
  | { tipo: 'nota'; lista: boolean }
  | { tipo: 'relato'; texto: string }
  | { tipo: 'no_es_eso' }
  | { tipo: 'elegir_tipo'; elegido: TipoElegible }
  | { tipo: 'ninguno' }
  | { tipo: 'compre_en_mexico' }
  | { tipo: 'deshacer' }
  | { tipo: 'cuenta_terminada' }
  | { tipo: 'pedir_inicio'; modo?: 'plazos' }
  | { tipo: 'inicio_fallo' };

// --- Derivados ---------------------------------------------------------------

/** Un camino se ofrece solo con su bandera encendida. El reclamo con ticket siempre está. */
export function caminoHabilitado(tipo: TipoElegible, config: ConfigEntrada): boolean {
  switch (tipo) {
    case 'boleta':
      return true;
    case 'suscripcion':
      return config.suscripciones;
    case 'pase_abordar':
      return config.vuelos;
    case 'estado_cuenta':
      return config.cobros;
  }
}

/** Opciones de «¿Qué es esta foto?»: una por camino activo (EV-08, EV-132). */
export function opcionesTipo(config: ConfigEntrada): TipoElegible[] {
  return TIPOS_ELEGIBLES.filter(t => caminoHabilitado(t, config));
}

/** La suscripción no pide relato; los demás caminos sí. */
export function pideRelato(tipo: TipoElegible): boolean {
  return tipo !== 'suscripcion';
}

/** Hay relato: una nota de voz o un texto con el largo mínimo de la API. */
export function hayRelato(estado: EstadoEntrada): boolean {
  return estado.tieneNota || estado.relatoEscrito.trim().length >= RELATO_MIN;
}

/** Clasificación con duda: tipo `otro`, confianza menor a 0,7 o camino apagado. */
export function clasificacionConDuda(c: Clasificacion, config: ConfigEntrada): boolean {
  return c.tipo === 'otro' || c.confianza < CONFIANZA_MINIMA || !caminoHabilitado(c.tipo, config);
}

/** Tipo confirmado (R18): confianza de 0,7 o más con camino activo, o elección manual. */
export function tipoConfirmado(estado: EstadoEntrada, config: ConfigEntrada): TipoElegible | null {
  if (estado.foto.fase !== 'leida' || estado.noReconocido) return null;
  if (estado.tipoElegido) return caminoHabilitado(estado.tipoElegido, config) ? estado.tipoElegido : null;
  if (estado.preguntando) return null;
  const c = estado.foto.clasificacion;
  if (clasificacionConDuda(c, config) || c.tipo === 'otro') return null;
  return c.tipo;
}

/** País de la foto. Sin dato el servidor supone México (01 §2.2). */
export function paisDeLaFoto(estado: EstadoEntrada): Pais | null {
  return estado.foto.fase === 'leida' ? estado.foto.clasificacion.pais : null;
}

/** El país leído no está habilitado y la persona no lo corrigió (EV-133). */
export function paisNoHabilitado(estado: EstadoEntrada, config: ConfigEntrada): boolean {
  const pais = paisDeLaFoto(estado);
  return pais !== null && !config.paisesHabilitados.includes(pais) && !estado.paisCorregido;
}

/** Las tres condiciones de R18 para iniciar: tipo confirmado, camino habilitado y relato si el tipo lo pide. */
export function listoParaIniciar(estado: EstadoEntrada, config: ConfigEntrada): boolean {
  const tipo = tipoConfirmado(estado, config);
  if (!tipo || paisNoHabilitado(estado, config)) return false;
  return !pideRelato(tipo) || hayRelato(estado);
}

/** «Solo guardar mis plazos»: con PLAZOS, ticket confirmado y país habilitado. No pide relato. */
export function ofrecePlazos(estado: EstadoEntrada, config: ConfigEntrada): boolean {
  return config.plazos && tipoConfirmado(estado, config) === 'boleta' && !paisNoHabilitado(estado, config);
}

/** La cuenta solo corre mientras se cumplan las condiciones: si algo cambia, se apaga sola. */
export function cuentaActiva(estado: EstadoEntrada, config: ConfigEntrada): boolean {
  return estado.disparo === 'cuenta' && !estado.iniciando && listoParaIniciar(estado, config);
}

export type Vista = 'inicio' | 'pregunta' | 'no_reconocido' | 'pais';

/** Qué pantalla toca. La pregunta aparece con duda o con «No es eso»; nunca durante la cuenta. */
export function vista(estado: EstadoEntrada, config: ConfigEntrada): Vista {
  if (estado.foto.fase !== 'leida') return 'inicio';
  if (estado.noReconocido) return 'no_reconocido';
  if (estado.tipoElegido === null && (estado.preguntando || clasificacionConDuda(estado.foto.clasificacion, config))) {
    return 'pregunta';
  }
  if (paisNoHabilitado(estado, config)) return 'pais';
  return 'inicio';
}

// --- Transiciones ------------------------------------------------------------

/** Tras un evento que puede disparar: cuenta si ya se cumple todo, o nada. */
function disparar(estado: EstadoEntrada, config: ConfigEntrada): EstadoEntrada {
  return { ...estado, disparo: listoParaIniciar(estado, config) ? 'cuenta' : 'ninguno' };
}

export function reducirEntrada(estado: EstadoEntrada, accion: AccionEntrada, config: ConfigEntrada): EstadoEntrada {
  switch (accion.tipo) {
    case 'foto_elegida':
      // Otra foto: la anterior deja de valer y la cuenta se cancela.
      return {
        ...estado,
        foto: { fase: 'subiendo', turno: accion.turno },
        tipoElegido: null,
        preguntando: false,
        noReconocido: false,
        paisCorregido: false,
        disparo: 'ninguno',
        cancelado: false,
      };

    case 'foto_leida': {
      if (estado.foto.fase !== 'subiendo' || estado.foto.turno !== accion.turno) return estado;
      const leida: EstadoEntrada = {
        ...estado,
        foto: { fase: 'leida', turno: accion.turno, entradaId: accion.entradaId, clasificacion: accion.clasificacion },
      };
      const tipo = tipoConfirmado(leida, config);
      // Tras «Deshacer», una lectura tardía solo muestra lo leído: no vuelve a contar.
      if (estado.cancelado) return { ...leida, disparo: 'ninguno' };
      // La nota ya había terminado: parte ahora si hay certeza. Con duda, la pregunta cancela (EV-130).
      if (estado.disparo === 'esperando') return disparar(leida, config);
      // La suscripción parte sola con la clasificación (EV-04).
      if (tipo === 'suscripcion') return disparar(leida, config);
      return { ...leida, disparo: 'ninguno' };
    }

    case 'foto_fallo':
      if (estado.foto.fase !== 'subiendo' || estado.foto.turno !== accion.turno) return estado;
      return { ...estado, foto: { fase: 'error', turno: accion.turno, mensaje: accion.mensaje }, disparo: 'ninguno' };

    case 'foto_vencida':
      return {
        ...estado,
        foto: { fase: 'error', turno: -1, mensaje: accion.mensaje },
        tipoElegido: null,
        preguntando: false,
        noReconocido: false,
        disparo: 'ninguno',
        iniciando: false,
      };

    case 'subir_otra':
      return {
        ...estado,
        foto: { fase: 'vacia' },
        tipoElegido: null,
        preguntando: false,
        noReconocido: false,
        paisCorregido: false,
        disparo: 'ninguno',
        cancelado: false,
      };

    case 'nota': {
      // Grabar otra nota es un acto explícito: deja atrás un «Deshacer» anterior.
      const conNota = { ...estado, tieneNota: accion.lista, cancelado: accion.lista ? false : estado.cancelado };
      // Borrar la nota o empezar otra cancela cualquier disparo.
      if (!accion.lista) return { ...conNota, disparo: 'ninguno' };
      // Terminar de grabar es el disparador (toque en «Detener»).
      if (estado.foto.fase === 'subiendo') return { ...conNota, disparo: 'esperando' };
      return disparar(conNota, config);
    }

    case 'relato':
      // Escribir nunca dispara nada por sorpresa (EV-07).
      return { ...estado, relatoEscrito: accion.texto };

    case 'no_es_eso':
      // Cancela la cuenta y nada se inicia (EV-131).
      return { ...estado, preguntando: true, tipoElegido: null, noReconocido: false, disparo: 'ninguno' };

    case 'elegir_tipo': {
      if (!caminoHabilitado(accion.elegido, config)) return estado;
      const elegido = { ...estado, tipoElegido: accion.elegido, preguntando: false, noReconocido: false, cancelado: false };
      // La elección confirma el tipo: parte si ya hay nota o si es una suscripción.
      // Con relato escrito no parte: aparece «Hacer mi reclamo».
      if (accion.elegido === 'suscripcion' || estado.tieneNota) return disparar(elegido, config);
      return { ...elegido, disparo: 'ninguno' };
    }

    case 'ninguno':
      return { ...estado, noReconocido: true, preguntando: false, tipoElegido: null, disparo: 'ninguno' };

    case 'compre_en_mexico':
      return { ...estado, paisCorregido: true, disparo: 'ninguno' };

    case 'deshacer':
      // No se envió nada: foto, nota y texto quedan como estaban (EV-06). Si la cuenta o la espera
      // estaban en curso, la cancelación vale también para la clasificación que todavía no llega.
      if (estado.disparo === 'ninguno') return estado;
      return { ...estado, disparo: 'ninguno', cancelado: true };

    case 'cuenta_terminada':
      if (!cuentaActiva(estado, config)) return { ...estado, disparo: 'ninguno' };
      return { ...estado, disparo: 'ninguno', iniciando: true };

    case 'pedir_inicio': {
      if (estado.iniciando) return estado;
      const puede = accion.modo === 'plazos' ? ofrecePlazos(estado, config) : listoParaIniciar(estado, config);
      return puede ? { ...estado, disparo: 'ninguno', cancelado: false, iniciando: true } : estado;
    }

    case 'inicio_fallo':
      return { ...estado, iniciando: false };
  }
}
