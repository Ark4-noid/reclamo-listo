// La tarea diaria de avisos de plazo (docs/spec/v2/06 §6, R2 y R3). La invoca `GET /api/cron/avisos`.
// Cada aviso se reserva con SET NX antes de salir (`reservarAvisoPlazo`) y viaja con su clave de
// idempotencia (`aviso:{id}:{plazo}:{tipoAviso}`): repetir la tarea no reenvía nada (EV-69, EV-106).
// En modo demostración todo va al buzón de prueba; la persona va en copia solo si su correo está
// en la lista permitida.
import type { Efecto, RepositorioCasos, ServicioCorreo } from '@/contracts';
import { desdeAvisos } from './agregado';
import { avisosPendientes, proximoAviso } from './avisos';

export type DepsDespacho = {
  casos: Pick<RepositorioCasos, 'leerPlazos' | 'guardarPlazos' | 'plazosConAvisoHasta' | 'reservarAvisoPlazo'>;
  correo: ServicioCorreo;
  ahora: Date;
  urlBase: string;
  buzonDemo: string;
  permitidos: readonly string[];
  segundosDemo?: number;
  /** Agregados por tanda. El repositorio acepta de 1 a 100. */
  limite?: number;
};

export type ResultadoDespacho = { revisados: number; enviados: number; fallidos: number };

function copiaPermitida(correo: string, d: DepsDespacho): string | undefined {
  const normal = correo.trim().toLowerCase();
  const lista = new Set(d.permitidos.map(c => c.trim().toLowerCase()));
  return lista.has(normal) && normal !== d.buzonDemo.trim().toLowerCase() ? normal : undefined;
}

export async function despacharAvisos(d: DepsDespacho): Promise<ResultadoDespacho> {
  const ids = await d.casos.plazosConAvisoHasta(d.ahora, d.limite ?? 50);
  const resultado: ResultadoDespacho = { revisados: ids.length, enviados: 0, fallidos: 0 };
  for (const id of ids) {
    const agregado = await d.casos.leerPlazos(id);
    if (!agregado?.correo) continue;
    const opciones = { urlBase: d.urlBase, segundosDemo: d.segundosDemo, desde: desdeAvisos(agregado), ahora: d.ahora };
    const avisos = { ...agregado.avisos };
    for (const aviso of avisosPendientes(agregado, opciones)) {
      if (!(await d.casos.reservarAvisoPlazo(id, aviso.clave))) continue;
      let efecto: Efecto;
      try {
        const { id: idProveedor } = await d.correo.enviar({
          para: d.buzonDemo,
          cc: copiaPermitida(agregado.correo, d),
          asunto: aviso.correo.asunto,
          texto: aviso.correo.texto,
          html: aviso.correo.html,
          claveIdempotencia: aviso.claveIdempotencia,
        });
        efecto = { estado: 'hecho', clave: aviso.claveIdempotencia, idProveedor, en: d.ahora.toISOString() };
        resultado.enviados += 1;
      } catch (e) {
        // La reserva ya se tomó: no se reintenta en otra tanda para no duplicar. Queda registrado.
        console.error('[plazos] aviso no enviado', aviso.claveIdempotencia, e instanceof Error ? e.message : e);
        efecto = { estado: 'fallo', clave: aviso.claveIdempotencia, idProveedor: null, en: d.ahora.toISOString() };
        resultado.fallidos += 1;
      }
      avisos[aviso.clave] = efecto;
    }
    const actualizado = { ...agregado, avisos };
    // Un aviso fallido no vuelve a la agenda: se marca como resuelto para el cálculo del próximo.
    const paraAgenda = {
      ...actualizado,
      avisos: Object.fromEntries(Object.entries(avisos).map(([k, v]) => [k, v.estado === 'fallo' ? { ...v, estado: 'hecho' as const } : v])),
    };
    await d.casos.guardarPlazos(actualizado, proximoAviso(paraAgenda, opciones));
  }
  return resultado;
}
