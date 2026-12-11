import {
  Caso, CompletarDatosPeticion, ErrorReclamo, ESTADOS_ENVIADOS, MAX_ENVIOS_DATOS,
} from '@/contracts';
import { sanearRelatosDelCaso } from './tipos/textoPersona';

/** Construye el siguiente registro. El repositorio confirma este resultado por CAS. */
export function aplicarDatos(caso: Caso, peticion: CompletarDatosPeticion, ahora: Date): Caso {
  const { respuestas, versionEsperada } = CompletarDatosPeticion.parse(peticion);
  if (caso.versionDatos !== versionEsperada) throw new ErrorReclamo('VERSION_DESACTUALIZADA');
  if (caso.enviosDatos >= MAX_ENVIOS_DATOS) throw new ErrorReclamo('LIMITE_DATOS');
  if (caso.estado === 'procesando') throw new ErrorReclamo('CORRIDA_EN_CURSO');
  if (ESTADOS_ENVIADOS.includes(caso.estado) || caso.envio !== null) {
    throw new ErrorReclamo('ESTADO_INVALIDO');
  }
  return Caso.parse(sanearRelatosDelCaso({
    ...caso,
    respuestas: { ...caso.respuestas, ...respuestas },
    pais: respuestas.pais ?? caso.pais,
    relatoEscrito: respuestas.relato ?? caso.relatoEscrito,
    versionDatos: caso.versionDatos + 1,
    enviosDatos: caso.enviosDatos + 1,
    actualizadoEn: ahora.toISOString(), estado: 'recibido', runId: null, error: null,
    // Los datos brutos y las respuestas se conservan. Se invalida todo resultado derivado.
    hechos: null, derecho: null, normas: [], plazos: [], canal: null, carta: null,
    revision: null, escalamiento: null,
    vuelo: caso.vuelo ? { ...caso.vuelo, compensacion: null } : null,
    cobro: caso.cobro ? { ...caso.cobro, limite: null } : null,
  }));
}

/** Una revisión de datos posterior no es un reintento de la corrida fallida. */
export function esRecalculoPorDatos(caso: Caso): boolean {
  return caso.corridas > 0 && caso.versionDatos > caso.versionDatosProcesada;
}
