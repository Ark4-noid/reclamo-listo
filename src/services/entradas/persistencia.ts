import { z } from 'zod';
import { Clasificacion, ErrorReclamo, IniciarEntradaRespuesta, MimeAudio, MimeBoleta, Pais, type ArchivoFoto } from '@/contracts';
import { nuevoCasoId } from '@/lib/ids';
import type { AlmacenRedis } from '@/services/redis/almacen';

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
    /** Freeze the first selection; the domain creates its receipt, record and files atomically. */
    async iniciarUnaVez(id: string, propuesto: PlanInicio, crear: (plan: PlanInicio) => Promise<IniciarEntradaRespuesta>) {
      const recibo = claveInicio(id);
      await almacen.set(recibo, JSON.stringify(PlanInicio.parse(propuesto)), { nx: true, px: VIDA_ENTRADA_MS });
      const crudo = await almacen.get(recibo);
      // A previous request may have completed and removed its plan while this one was reading.
      const anterior = await almacen.get(claveResultado(id));
      if (anterior) {
        await almacen.del(clave(id), recibo);
        return { resultado: IniciarEntradaRespuesta.parse(JSON.parse(anterior)), creado: false };
      }
      if (!crudo) throw new ErrorReclamo('ENTRADA_VENCIDA');
      const resultado = await crear(PlanInicio.parse(JSON.parse(crudo)));
      const creado = await almacen.set(claveResultado(id), JSON.stringify(resultado), { nx: true, ex: VIDA_RESULTADO_S });
      // The receipt now protects late requests; keep no extra photo, story or audio copy here.
      await almacen.del(clave(id), recibo);
      return { resultado, creado };
    },
  };
}

export type RepositorioEntradas = ReturnType<typeof crearRepositorioEntradas>;
