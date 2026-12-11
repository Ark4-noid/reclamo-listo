import { z } from 'zod';
import { Clasificacion, ErrorReclamo, IniciarEntradaRespuesta, MimeAudio, MimeBoleta, Pais, type ArchivoFoto } from '@/contracts';
import { nuevoCasoId } from '@/lib/ids';
import type { AlmacenRedis } from '@/services/redis/almacen';
import { sanearTextoDelTipo } from '@/services/tipos/textoPersona';

export const VIDA_ENTRADA_MS = 3_600_000;
const VIDA_RESULTADO_S = 45 * 86_400;
const Entrada = z.object({
  id: z.string(),
  venceEn: z.number(),
  foto: z.object({ mime: MimeBoleta, base64: z.string() }),
  clasificacion: Clasificacion,
});
export type Entrada = z.infer<typeof Entrada>;
const PlanInicio = z.object({
  tipo: IniciarEntradaRespuesta.shape.tipo,
  pais: Pais,
  relatoEscrito: z.string().nullable(),
  audio: z.object({ mime: MimeAudio, base64: z.string() }).nullable(),
});
export type PlanInicio = z.infer<typeof PlanInicio>;

export function crearRepositorioEntradas(almacen: AlmacenRedis, ahora: () => Date) {
  const clave = (id: string) => `entrada:${id}`;
  const claveInicio = (id: string) => `entrada-inicio:${id}`;
  const claveResultado = (id: string) => `entrada-resultado:${id}`;
  const idValido = (id: string) => /^[A-Za-z0-9_-]{21}$/.test(id);
  return {
    async crear(foto: ArchivoFoto, clasificacion: Clasificacion): Promise<Entrada> {
      const id = nuevoCasoId();
      const entrada: Entrada = { id, venceEn: ahora().getTime() + VIDA_ENTRADA_MS,
        foto: { mime: foto.mime, base64: Buffer.from(foto.bytes).toString('base64') }, clasificacion };
      await almacen.set(clave(id), JSON.stringify(entrada), { px: VIDA_ENTRADA_MS });
      return entrada;
    },
    async leer(id: string): Promise<Entrada> {
      if (!idValido(id)) throw new ErrorReclamo('ENTRADA_VENCIDA');
      const crudo = await almacen.get(clave(id));
      if (!crudo) throw new ErrorReclamo('ENTRADA_VENCIDA');
      const entrada = Entrada.parse(JSON.parse(crudo));
      if (ahora().getTime() >= entrada.venceEn) throw new ErrorReclamo('ENTRADA_VENCIDA');
      return entrada;
    },
    async resultado(id: string): Promise<IniciarEntradaRespuesta | null> {
      if (!idValido(id)) throw new ErrorReclamo('ENTRADA_VENCIDA');
      const crudo = await almacen.get(claveResultado(id));
      return crudo ? IniciarEntradaRespuesta.parse(JSON.parse(crudo)) : null;
    },
    async cobrarSuscripcionUnaVez(id: string, permitir: () => Promise<boolean>): Promise<void> {
      const cupo = `entrada-cupo:${id}`;
      const marca = `pendiente:${nuevoCasoId()}`;
      if (await almacen.set(cupo, marca, { nx: true, px: VIDA_ENTRADA_MS })) {
        let admitida: boolean;
        try {
          admitida = await permitir();
        } catch (e) {
          await almacen.ejecutar('soltar', [cupo], [marca]);
          throw e;
        }
        await almacen.set(cupo, admitida ? 'si' : 'no', { px: VIDA_ENTRADA_MS });
        if (!admitida) throw new ErrorReclamo('LIMITE_ALCANZADO');
        return;
      }
      const limite = Date.now() + 1_500;
      do {
        const estado = await almacen.get(cupo);
        if (estado === 'si') return;
        if (estado === 'no') throw new ErrorReclamo('LIMITE_ALCANZADO');
        await new Promise<void>(r => setTimeout(r, 25));
      } while (Date.now() < limite);
      // An uncertain quota write never charges the same entry a second time.
      throw new ErrorReclamo('ENVIO_EN_CURSO');
    },
    /** Freeze the first selection; the domain creates its receipt, record and files atomically. */
    async iniciarUnaVez(id: string, propuesto: PlanInicio, crear: (plan: PlanInicio) => Promise<IniciarEntradaRespuesta>) {
      const recibo = claveInicio(id);
      const plan = PlanInicio.parse(propuesto);
      if (plan.tipo !== 'suscripcion') plan.relatoEscrito = sanearTextoDelTipo(plan.tipo === 'reclamo' ? 'defecto' : plan.tipo, plan.relatoEscrito);
      const primero = await almacen.set(recibo, JSON.stringify(plan), { nx: true, px: VIDA_ENTRADA_MS });
      const crudo = await almacen.get(recibo);
      // A previous request may have completed and removed its plan while this one was reading.
      const anterior = await almacen.get(claveResultado(id));
      if (anterior) {
        await almacen.del(clave(id), recibo);
        return { resultado: IniciarEntradaRespuesta.parse(JSON.parse(anterior)), creado: false };
      }
      if (!crudo) throw new ErrorReclamo('ENTRADA_VENCIDA');
      const resultado = await crear(PlanInicio.parse(JSON.parse(crudo)));
      await almacen.set(claveResultado(id), JSON.stringify(resultado), { nx: true, ex: VIDA_RESULTADO_S });
      // The receipt now protects late requests; keep no extra photo, story or audio copy here.
      await almacen.del(clave(id), recibo);
      return { resultado, creado: primero };
    },
  };
}

export type RepositorioEntradas = ReturnType<typeof crearRepositorioEntradas>;
