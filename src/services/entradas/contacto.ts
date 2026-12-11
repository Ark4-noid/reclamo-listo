import {
  ErrorReclamo, type ModuloSuscripciones, type Persona, type Suscripcion,
} from '@/contracts';
import { calcularAviso } from '@/orchestrator/suscripcion/aviso';

export type RegistrarContacto = (suscripcion: Suscripcion) => Promise<void>;
interface OpcionesContacto {
  modulo: ModuloSuscripciones;
  buzonDemo: string;
  segundosAviso?: number;
  registrar: RegistrarContacto;
}

/** Identity and reminder are committed together, before the existing idempotent sender runs. */
export function crearContactoSuscripcion({ modulo, buzonDemo, segundosAviso, registrar }: OpcionesContacto) {
  const { suscripciones: repo } = modulo.servicios;
  return async (id: string, datos: Persona): Promise<Suscripcion> => {
    const persona = { nombre: datos.nombre.trim(), correo: datos.correo.trim().toLowerCase() };
    if (!await repo.leer(id)) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
    let token = await repo.tomarCandadoEnvio(id);
    const limite = Date.now() + 1_500;
    while (token === null && Date.now() < limite) {
      await new Promise<void>(r => setTimeout(r, 25));
      token = await repo.tomarCandadoEnvio(id);
    }
    if (token === null) throw new ErrorReclamo('ENVIO_EN_CURSO');
    let suscripcion: Suscripcion;
    try {
      const s = await repo.leer(id);
      if (!s) throw new ErrorReclamo('SUSCRIPCION_NO_EXISTE');
      if (s.persona) {
        if (s.persona.nombre.trim() !== persona.nombre || s.persona.correo.trim().toLowerCase() !== persona.correo) {
          throw new ErrorReclamo('ESTADO_INVALIDO');
        }
        suscripcion = s;
      } else {
        if (s.estado !== 'preparada' || !s.solicitud || !s.datos) throw new ErrorReclamo('ESTADO_INVALIDO');
        const aviso = calcularAviso({
          id, datos: s.datos, persona, cierre: modulo.servicios.ahora(), segundosAviso, correoPermitido: true,
        });
        suscripcion = await repo.guardarConCandado(id, token, {
          persona, solicitud: { ...s.solicitud, correoContacto: persona.correo },
          // All demo mail goes to the test inbox, including first-visit reminders.
          aviso: { ...aviso, para: buzonDemo }, estado: 'vigilando',
        });
      }
    } finally {
      await repo.soltarCandadoEnvio(id, token);
    }
    // Repeated calls also repair an index/reminder write interrupted after contact was committed.
    await registrar(suscripcion);
    await modulo.asegurarAviso(id, modulo.servicios);
    return await repo.leer(id) ?? suscripcion;
  };
}
