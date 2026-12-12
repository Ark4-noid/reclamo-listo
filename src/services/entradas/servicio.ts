import {
  ErrorReclamo, type ArchivoFoto, type Clasificacion, type IniciarEntradaPeticion,
  type IniciarEntradaRespuesta, type Pais, type TipoDocumento,
  type Contenedor,
} from '@/contracts';
import type { Env, EnvFalso } from '@/lib/env';
import type { RepositorioEntradas } from './persistencia';
import { clasificarConTope, type ClasificarConSenal } from './clasificador';
import { clasificarConRapido, type OpcionesJev } from './jev';
import { ConfirmacionPendiente } from './http';

type BanderasEntrada = Pick<Env | EnvFalso,
  'SUSCRIPCIONES' | 'VUELOS' | 'COBROS' | 'PLAZOS' | 'PAISES_HABILITADOS' | 'PLAZOS_PAISES' | 'COBROS_PAISES'>;

export function documentoHabilitado(tipo: TipoDocumento, banderas: BanderasEntrada): boolean {
  switch (tipo) {
    case 'boleta': return true;
    case 'suscripcion': return banderas.SUSCRIPCIONES;
    case 'pase_abordar': return banderas.VUELOS;
    case 'estado_cuenta': return banderas.COBROS;
    case 'otro': return false;
  }
}

interface OpcionesEntradas {
  repo: RepositorioEntradas;
  clasificar: ClasificarConSenal;
  banderas: BanderasEntrada;
  contenedor: Contenedor;
  /** Clasificador rápido (Jev). null: bandera apagada o sin clave, clasifica solo Claude. */
  jev?: OpcionesJev | null;
}

export function crearServicioEntradas({ repo, clasificar, banderas, contenedor, jev = null }: OpcionesEntradas) {
  return {
    async crear(foto: ArchivoFoto, nombreArchivo: string, zonaHoraria?: string) {
      // Primero Jev (tope propio de 3 s); si duda, Claude con su presupuesto completo de 8 s.
      let { clasificacion } = await clasificarConRapido({ imagen: foto, zonaHoraria }, {
        jev, claude: () => clasificarConTope(clasificar, { imagen: foto, nombreArchivo, zonaHoraria }),
      });
      if (!documentoHabilitado(clasificacion.tipo, banderas)) {
        clasificacion = { ...clasificacion, tipo: 'otro', confianza: 0 };
      }
      const entrada = await repo.crear(foto, clasificacion);
      return { id: entrada.id, clasificacion };
    },

    async iniciar(id: string, datos: IniciarEntradaPeticion, ip: string) {
      const anterior = await repo.resultado(id);
      if (anterior) return { resultado: anterior, creado: false };
      const entrada = await repo.leer(id).catch(async e => {
        // Another request may publish the result and remove the photo between these two reads.
        const resultado = await repo.resultado(id);
        if (resultado) return resultado;
        throw e;
      });
      if ('url' in entrada) return { resultado: entrada, creado: false };
      const tipo = datos.tipoElegido ?? entrada.clasificacion.tipo;
      if (!documentoHabilitado(tipo, banderas)) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
      if (!datos.tipoElegido && entrada.clasificacion.confianza < 0.7) throw new ConfirmacionPendiente();
      const pais: Pais = datos.pais ?? entrada.clasificacion.pais ?? 'MX';
      if (!banderas.PAISES_HABILITADOS.includes(pais)
        || (tipo === 'suscripcion' && pais !== 'MX')
        || (tipo === 'pase_abordar' && pais !== 'MX')
        || (tipo === 'estado_cuenta' && !banderas.COBROS_PAISES.includes(pais))) {
        throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
      }
      if (datos.modo && (tipo !== 'boleta' || !banderas.PLAZOS || !banderas.PLAZOS_PAISES.includes(pais))) {
        throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
      }
      if (tipo !== 'suscripcion' && datos.modo !== 'plazos' && !datos.relato && !datos.audio) {
        // The route translates this domain error to 422, without changing legacy HTTP mappings.
        throw new ErrorReclamo('RELATO_VACIO');
      }
      if (tipo === 'suscripcion' && !contenedor.suscripciones) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');

      const tipoDestino = tipo === 'suscripcion' ? 'suscripcion'
        : tipo === 'pase_abordar' ? 'vuelo' : tipo === 'estado_cuenta' ? 'cobro' : datos.modo === 'plazos' ? 'plazos' : 'reclamo';
      return repo.iniciarUnaVez(id, {
        tipo: tipoDestino, pais, relatoEscrito: datos.relato ?? null,
        audio: datos.audio ? { mime: datos.audio.mime, base64: Buffer.from(datos.audio.bytes).toString('base64') } : null,
      }, async plan => {
        const documento = plan.tipo === 'suscripcion' ? 'suscripcion' : plan.tipo === 'vuelo' ? 'pase_abordar'
          : plan.tipo === 'cobro' ? 'estado_cuenta' : 'boleta';
        if (!documentoHabilitado(documento, banderas) || !banderas.PAISES_HABILITADOS.includes(plan.pais)
          || (plan.tipo === 'suscripcion' && !contenedor.suscripciones)
          || ((plan.tipo === 'plazos' || plan.tipo === 'retracto') && !banderas.PLAZOS)) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
        const foto = { mime: entrada.foto.mime, bytes: new Uint8Array(Buffer.from(entrada.foto.base64, 'base64')) };
        const opciones = { claveIdempotencia: `entrada:${id}` };
        if (plan.tipo === 'suscripcion') {
          const modulo = contenedor.suscripciones!;
          await repo.cobrarSuscripcionUnaVez(id, () => modulo.servicios.limites.permitir(ip, 'crear'));
          const suscripcion = await modulo.servicios.suscripciones.crear({ persona: null, captura: foto }, opciones);
          return { tipo: 'suscripcion', id: suscripcion.id, url: `/suscripcion/${suscripcion.id}` } satisfies IniciarEntradaRespuesta;
        }
        const tipoCaso = plan.tipo === 'reclamo' ? 'defecto' : plan.tipo;
        const caso = await contenedor.servicios.casos.crear({
          tipo: tipoCaso, persona: null, pais: plan.pais, boleta: foto,
          relatoEscrito: plan.relatoEscrito,
          audio: plan.audio ? { mime: plan.audio.mime, bytes: new Uint8Array(Buffer.from(plan.audio.base64, 'base64')) } : null,
        }, opciones);
        if (!caso.clasificacion) await contenedor.servicios.casos.guardar(caso.id, { clasificacion: entrada.clasificacion satisfies Clasificacion });
        return { tipo: tipoCaso === 'defecto' ? 'reclamo' : tipoCaso, id: caso.id, url: `/caso/${caso.id}` } satisfies IniciarEntradaRespuesta;
      });
    },
  };
}
