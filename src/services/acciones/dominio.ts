// Lo que las acciones de correo necesitan del dominio. Dos operaciones, y nada más:
//   - `leer`: lectura PURA (`leerSinEfectos`, R2). La usan la página `/a/[token]` y la reconciliación de R1.
//   - `ejecutar`: llama a los MISMOS servicios que `POST /api/casos/:id/seguimiento` y
//     `POST /api/suscripciones/:id/decidir`. Sus candados y claves de correo salen del id y de la decisión,
//     nunca del `jti`: dos tokens distintos para el mismo caso no duplican efectos.
import { ErrorReclamo, type CargaAccion, type Contenedor, type Fecha, type OpcionAccion, type Pais } from '@/contracts';
import { monto } from '@/lib/fechas';

export type TipoAccion = CargaAccion['t'];

/** Las dos opciones de cada tipo. El token solo sirve dentro de su par. */
export const PAR: Readonly<Record<TipoAccion, readonly [OpcionAccion, OpcionAccion]>> = {
  caso: ['resuelto', 'sin_respuesta'],
  suscripcion: ['cancelar', 'mantener'],
};

export function enPar(t: TipoAccion, opcion: OpcionAccion): boolean {
  return PAR[t].includes(opcion);
}

/** Página a la que vuelve la persona: la del caso o la de la suscripción. */
export function destinoDe(t: TipoAccion, id: string): string {
  return `${t === 'caso' ? '/caso' : '/suscripcion'}/${encodeURIComponent(id)}`;
}

export type DecisionDominio = {
  opcion: OpcionAccion;
  /** false: la decisión quedó congelada pero su efecto no terminó (p. ej., cancelación sin correo enviado). */
  completa: boolean;
};

type VistaComun = {
  id: string;
  /** La decisión que ya tiene el dominio, o null. */
  decision: DecisionDominio | null;
  /** El dominio aceptaría una decisión ahora. */
  decidible: boolean;
};

export type VistaDominio =
  | (VistaComun & { t: 'caso'; tienda: string | null; pais: Pais | null })
  | (VistaComun & { t: 'suscripcion'; servicio: string | null; montoTexto: string | null; fechaCobro: Fecha | null });

export interface PuertoDominio {
  /** Sin escrituras ni transiciones. null: el registro ya no existe. */
  leer(t: TipoAccion, id: string): Promise<VistaDominio | null>;
  /** Lanza ErrorReclamo con el código del servicio. */
  ejecutar(t: TipoAccion, id: string, opcion: OpcionAccion): Promise<void>;
}

export function crearPuertoDominio(contenedor: Contenedor): PuertoDominio {
  return {
    async leer(t, id) {
      if (t === 'caso') {
        const caso = await contenedor.servicios.casos.leerSinEfectos(id);
        if (!caso) return null;
        const respuesta = caso.seguimiento?.respuesta;
        // `responderSeguimiento` cambia estado y respuesta en una sola escritura: una decisión siempre está completa.
        const decision: DecisionDominio | null = respuesta === 'resuelto' || respuesta === 'sin_respuesta'
          ? { opcion: respuesta, completa: true }
          : caso.estado === 'resuelto' ? { opcion: 'resuelto', completa: true }
            : caso.estado === 'escalado' ? { opcion: 'sin_respuesta', completa: true } : null;
        return {
          t, id: caso.id, decision,
          decidible: decision === null && caso.seguimiento !== null && (caso.estado === 'enviado' || caso.estado === 'toca_seguimiento'),
          tienda: caso.hechos?.tienda ?? null,
          pais: caso.pais,
        };
      }
      const modulo = contenedor.suscripciones;
      if (!modulo) return null; // SUSCRIPCIONES apagada: para la persona, el registro no existe.
      const s = await modulo.servicios.suscripciones.leerSinEfectos(id);
      if (!s) return null;
      const decision: DecisionDominio | null = s.decision
        ? {
          opcion: s.decision.opcion,
          completa: s.decision.opcion === 'mantener' ? s.estado === 'mantenida' : s.estado === 'solicitud_enviada',
        }
        : null;
      const importe = s.datos?.monto ?? null;
      return {
        t, id: s.id, decision,
        decidible: decision === null && (s.estado === 'vigilando' || s.estado === 'toca_decidir')
          && s.aviso !== null && s.solicitud !== null && s.datos !== null,
        servicio: s.datos?.servicio ?? null,
        montoTexto: importe === null ? null : monto(importe, 'MXN'),
        fechaCobro: s.datos?.fechaCobro ?? null,
      };
    },

    async ejecutar(t, id, opcion) {
      if (!enPar(t, opcion)) throw new ErrorReclamo('DATOS_INVALIDOS');
      if (t === 'caso') {
        await contenedor.responderSeguimiento(id, opcion as 'resuelto' | 'sin_respuesta', contenedor.servicios);
        return;
      }
      const modulo = contenedor.suscripciones;
      if (!modulo) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
      await modulo.decidir(id, opcion as 'cancelar' | 'mantener', modulo.servicios);
    },
  };
}
