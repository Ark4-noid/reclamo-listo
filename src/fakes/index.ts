// Contenedor falso (USE_FAKES=1): orquestador y servicios en memoria. Solo desarrollo local y pruebas.
import type { Contenedor } from '@/contracts';
import { crearMensajeroFalso, type OpcionesMensajeroFalso } from './mensajeroFalso';
import { crearOrquestadorFalso, type OpcionesOrquestadorFalso } from './orquestadorFalso';
import { crearRepositorioMemoria } from './repositorioMemoria';
import { crearCorreoConsola, crearLimitesAbiertos, crearPdfSimple, crearTranscripcionFija, type CorreoFalso } from './serviciosFalsos';

export * from './casoEjemplo';
export * from './eventosEjemplo';
export * from './mensajeroFalso';
export * from './orquestadorFalso';
export * from './repositorioMemoria';
export * from './serviciosFalsos';
// Módulo «Cancela a tiempo». El contenedor (src/lib/container.ts) arma `suscripciones` con estas piezas.
export * from './suscripcionEjemplo';
export * from './eventosSuscripcion';
export * from './orquestadorSuscripcionFalso';
export * from './repositorioSuscripcionesMemoria';

export type OpcionesContenedorFalso = OpcionesOrquestadorFalso & Partial<OpcionesMensajeroFalso> & {
  ahora?: () => Date;
  correoSilencioso?: boolean;
};

export type ContenedorFalso = Contenedor & { correo: CorreoFalso };

export function crearContenedorFalso(o: OpcionesContenedorFalso = {}): ContenedorFalso {
  const ahora = o.ahora ?? (() => new Date());
  const buzonDemo = o.buzonDemo ?? 'buzon-demo@reclamolisto.test';
  const permitidos = o.permitidos ?? [];
  const correo = crearCorreoConsola({ buzonDemo, permitidos, silencioso: o.correoSilencioso });
  const mensajero = crearMensajeroFalso({
    buzonDemo,
    permitidos,
    segundosSeguimiento: o.segundosSeguimiento,
    urlBase: o.urlBase ?? 'http://localhost:3000',
  });
  return {
    correo,
    servicios: {
      casos: crearRepositorioMemoria({ ahora }),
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
