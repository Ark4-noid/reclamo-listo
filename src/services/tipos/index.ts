import { ErrorReclamo, type Caso, type RespuestasDatos, type TipoCaso } from '@/contracts';

export type DatoFaltante = { campo: keyof RespuestasDatos; pregunta: string };

/** Punto estable de R17. Los módulos de C7/C8/C9 declaran sus propios datos faltantes. */
export interface ModuloTipo {
  tipo: TipoCaso;
  datosFaltantes(caso: Caso): DatoFaltante[];
}

export function crearRegistroTipos(modulos: readonly ModuloTipo[]): ReadonlyMap<TipoCaso, ModuloTipo> {
  const registro = new Map<TipoCaso, ModuloTipo>();
  for (const modulo of modulos) {
    if (registro.has(modulo.tipo)) throw new Error(`El tipo ${modulo.tipo} ya está registrado`);
    registro.set(modulo.tipo, modulo);
  }
  return registro;
}

/** La ruta puede mostrar las preguntas antes de adquirir la corrida o gastar su presupuesto. */
export function datosFaltantes(caso: Caso, modulo: ModuloTipo): DatoFaltante[] {
  if (caso.tipo !== modulo.tipo) throw new ErrorReclamo('CAMINO_NO_DISPONIBLE');
  return modulo.datosFaltantes(caso);
}

export function exigirDatosCompletos(caso: Caso, modulo: ModuloTipo): void {
  if (datosFaltantes(caso, modulo).length > 0) throw new ErrorReclamo('FALTAN_DATOS');
}
