// Servicios de «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, secciones 5, 6 y 8). Paquete N3.
//
// El contenedor (src/lib/container.ts) importa de aquí exactamente estos dos nombres, con estas firmas:
//   - crearRepositorioSuscripciones(almacen, opciones) → RepositorioSuscripciones         (./repositorio.ts)
//   - crearMensajeroSuscripciones(opciones) → { asegurarAviso, decidir, retirarAvisos }   (./mensajero.ts)
export { crearRepositorioSuscripciones, type OpcionesRepositorioSuscripciones } from './repositorio';
export {
  ESPERA_CANDADO_MS, VENTANA_REINTENTO_MS, crearMensajeroSuscripciones, cuerpoAvisoSuscripcion, cuerpoSolicitudCancelacion,
  type MensajeroSuscripciones, type OpcionesMensajeroSuscripciones,
} from './mensajero';
