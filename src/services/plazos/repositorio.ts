import { AgregadoPlazos, ErrorReclamo, type RepositorioCasos, type RepositorioIndiceCorreo } from '@/contracts';
import { sumarDias } from '@/lib/fechas';
import type { AlmacenRedis } from '../redis/almacen';

export type RepositorioPlazos = Pick<RepositorioCasos, 'guardarPlazos' | 'leerPlazos' | 'plazosConAvisoHasta' | 'reservarAvisoPlazo'>;

/** Conserva siete días completos después de la última fecha, hasta el fin del día UTC. */
export function venceAgregadoPlazos(plazos: AgregadoPlazos['plazos']): string {
  const fechas = plazos.flatMap(p => p.vence ? [p.vence] : []).sort();
  const ultima = fechas.at(-1);
  if (!ultima) throw new ErrorReclamo('FALTAN_DATOS');
  return `${sumarDias(ultima, 7)}T23:59:59.999Z`;
}

export function crearRepositorioPlazos(almacen: AlmacenRedis, o: {
  ahora?: () => Date; prefijo?: string; indiceCorreo?: RepositorioIndiceCorreo;
} = {}): RepositorioPlazos {
  const ahora = o.ahora ?? (() => new Date());
  const prefijo = o.prefijo ?? '';
  const agenda = `${prefijo}plazos:avisos`;
  const idValido = (id: string) => {
    if (!/^[A-Za-z0-9_-]{21,128}$/.test(id)) throw new ErrorReclamo('DATOS_INVALIDOS');
    return `${prefijo}plazos:${id}`;
  };
  const leerPlazos = async (id: string): Promise<AgregadoPlazos | null> => {
    const crudo = await almacen.get(idValido(id));
    if (!crudo) return null;
    try {
      const resultado = AgregadoPlazos.safeParse(JSON.parse(crudo));
      if (resultado.success) return Date.parse(resultado.data.venceEn) > ahora().getTime() ? resultado.data : null;
    } catch { /* Un registro anterior o corrupto no derriba la lectura pública. */ }
    console.error('[plazos] no se pudo leer el agregado');
    return null;
  };
  return {
    leerPlazos,
    async guardarPlazos(entrada, proximoAviso) {
      const propuesta = AgregadoPlazos.parse({ ...entrada, venceEn: venceAgregadoPlazos(entrada.plazos) });
      const principal = idValido(propuesta.id);
      for (let intento = 0; intento < 12; intento++) {
        const crudo = await almacen.get(principal);
        let anterior: ReturnType<typeof AgregadoPlazos.safeParse> | null = null;
        try { anterior = crudo ? AgregadoPlazos.safeParse(JSON.parse(crudo)) : null; } catch { /* Permite reparar un agregado corrupto mediante CAS. */ }
        const previo = anterior?.success ? anterior.data : null;
        const avisos = { ...previo?.avisos, ...propuesta.avisos };
        for (const [clave, efecto] of Object.entries(previo?.avisos ?? {})) {
          if (efecto.estado === 'cancelado' || (efecto.estado === 'hecho' && avisos[clave]?.estado !== 'cancelado')) avisos[clave] = efecto;
        }
        let correo = propuesta.correo;
        let cambiosCorreo = previo?.cambiosCorreo ?? propuesta.cambiosCorreo;
        if (previo && propuesta.cambiosCorreo < previo.cambiosCorreo) correo = previo.correo;
        else if (previo && correo !== previo.correo && previo.correo !== null) {
          if (previo.cambiosCorreo >= 3) throw new ErrorReclamo('LIMITE_CAMBIOS_CORREO');
          cambiosCorreo = previo.cambiosCorreo + 1;
        }
        const agregado = AgregadoPlazos.parse({ ...propuesta, correo, cambiosCorreo, avisos, actualizadoEn: ahora().toISOString() });
        const vence = Date.parse(agregado.venceEn);
        if (vence <= ahora().getTime() || (proximoAviso && (!Number.isFinite(proximoAviso.getTime()) || proximoAviso.getTime() >= vence))) throw new ErrorReclamo('DATOS_INVALIDOS');
        const resultado = await almacen.ejecutar('plazos', [principal, agenda], ['guardar', JSON.stringify(agregado), String(vence), agregado.id, proximoAviso ? String(proximoAviso.getTime()) : '', crudo ?? '']);
        if (resultado === 'conflicto') continue;
        if (agregado.correo) await o.indiceCorreo?.registrar({ tipo: 'plazos', id: agregado.id, correo: agregado.correo, venceEn: agregado.venceEn })
          .catch(() => console.error('[plazos] no se pudo actualizar el índice de correo'));
        return agregado;
      }
      throw new ErrorReclamo('VERSION_DESACTUALIZADA');
    },
    async plazosConAvisoHasta(hasta, limite) {
      if (!Number.isFinite(hasta.getTime()) || !Number.isInteger(limite) || limite < 1 || limite > 100) throw new ErrorReclamo('DATOS_INVALIDOS');
      const respuesta: unknown = JSON.parse(await almacen.ejecutar('plazos', [agenda], ['hasta', String(hasta.getTime()), String(limite * 2)]));
      // Lua cjson representa una lista vacía como {}; el almacén falso devuelve [].
      const ids = Array.isArray(respuesta) ? respuesta.filter((id): id is string => typeof id === 'string') : [];
      const vivos: string[] = [];
      for (const id of ids) {
        if (await leerPlazos(id)) vivos.push(id);
        else await almacen.ejecutar('plazos', [idValido(id), agenda], ['limpiar', id]);
        if (vivos.length === limite) break;
      }
      return vivos;
    },
    async reservarAvisoPlazo(id, clave) {
      if (!/^[A-Za-z0-9:_-]{1,200}$/.test(clave)) throw new ErrorReclamo('DATOS_INVALIDOS');
      return await almacen.ejecutar('plazos', [idValido(id), `${prefijo}aviso-plazo:${id}:${clave}`], ['reservar']) === 'ok';
    },
  };
}
