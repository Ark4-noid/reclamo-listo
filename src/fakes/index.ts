// Contenedor falso (USE_FAKES=1): orquestador y servicios en memoria. Solo desarrollo local y pruebas.
import type { ClasificarDocumento, Contenedor } from '@/contracts';
import { crearMensajeroFalso, type OpcionesMensajeroFalso } from './mensajeroFalso';
import { crearOrquestadorFalso, type OpcionesOrquestadorFalso } from './orquestadorFalso';
import { crearRepositorioMemoria } from './repositorioMemoria';
import { crearClasificadorFalso, type BanderasClasificacion } from './clasificadorFalso';
import { crearRepositorioIndiceCorreo } from '@/services/indiceCorreo';
import { crearAlmacenMemoria } from '@/services/redis/almacenMemoria';
import { cobrosActivos, suscripcionesActivas, vuelosActivos } from '@/lib/env';
import { crearCorreoConsola, crearLimitesAbiertos, crearPdfSimple, crearTranscripcionFija, type CorreoFalso } from './serviciosFalsos';

export * from './casoEjemplo';
export * from './eventosEjemplo';
export * from './mensajeroFalso';
export * from './orquestadorFalso';
export * from './repositorioMemoria';
export * from './serviciosFalsos';
export * from './clasificadorFalso';
export * from './casosV2Ejemplo';
// Módulo «Cancela a tiempo». El contenedor (src/lib/container.ts) arma `suscripciones` con estas piezas.
export * from './suscripcionEjemplo';
export * from './eventosSuscripcion';
export * from './orquestadorSuscripcionFalso';
export * from './repositorioSuscripcionesMemoria';

export type OpcionesContenedorFalso = OpcionesOrquestadorFalso & Partial<OpcionesMensajeroFalso> & {
  ahora?: () => Date;
  correoSilencioso?: boolean;
  banderasClasificacion?: BanderasClasificacion;
  correoPepper?: string;
};

export type ContenedorFalso = Contenedor & { correo: CorreoFalso; clasificarDocumento: ClasificarDocumento };

export function crearContenedorFalso(o: OpcionesContenedorFalso = {}): ContenedorFalso {
  const ahora = o.ahora ?? (() => new Date());
  const buzonDemo = o.buzonDemo ?? 'buzon-demo@reclamolisto.test';
  const permitidos = o.permitidos ?? [];
  const correo = crearCorreoConsola({ buzonDemo, permitidos, silencioso: o.correoSilencioso });
  const almacenIndiceCorreo = crearAlmacenMemoria(ahora);
  const indiceCorreo = crearRepositorioIndiceCorreo(almacenIndiceCorreo, { pepper: o.correoPepper, ahora });
  const mensajero = crearMensajeroFalso({
    buzonDemo,
    permitidos,
    segundosSeguimiento: o.segundosSeguimiento,
    urlBase: o.urlBase ?? 'http://localhost:3000',
  });
  return {
    almacenIndiceCorreo,
    correo,
    clasificarDocumento: crearClasificadorFalso(o.banderasClasificacion ?? {
      suscripciones: suscripcionesActivas(), vuelos: vuelosActivos(), cobros: cobrosActivos(),
    }),
    servicios: {
      indiceCorreo,
      casos: crearRepositorioMemoria({ ahora, indiceCorreo }),
      transcripcion: crearTranscripcionFija(),
      correo,
      pdf: crearPdfSimple(),
      limites: crearLimitesAbiertos(),
      ahora,
    },
    procesarCaso: crearOrquestadorFalso({ pausaMs: o.pausaMs }),
    ...mensajero,
  };
}
