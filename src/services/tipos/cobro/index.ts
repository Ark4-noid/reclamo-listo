// Módulo del tipo `cobro` (C9, docs/spec/v2/08-cobros-indebidos.md). Se registra con una línea en ../index.ts.
import { ErrorReclamo, parrafosCarta, type Caso, type ResumenCaso } from '@/contracts';
import { fechaLarga, fechaSinAnio, montoConMoneda } from '@/lib/fechas';
import type { DatoFaltante, ModuloTipo } from '../contrato';
import { resumenDefecto } from '../defecto/resumen';
import { avisosCobro } from './avisos';
import { comercioPrincipal, pendienteDeSeleccion, reconoceDe, taparDatos } from './borde';
import { cartaCobro, filasDeContexto, validarCartaCobro } from './carta';
import { escalamientoCobro } from './escalamiento';
import { procesarCobro } from './procesar';

/** De a una pregunta, y solo cuando ya hay filas leídas: antes, la corrida lee la captura. */
export function datosFaltantesCobro(caso: Caso): DatoFaltante[] {
  if (!caso.cobro || (caso.pais ?? 'MX') !== 'MX') return [];
  const faltan: DatoFaltante[] = [];
  if (pendienteDeSeleccion(caso)) faltan.push({ campo: 'senalados', pregunta: '¿Cuál de estos cobros quieres reclamar?' });
  if (!reconoceDe(caso)) faltan.push({ campo: 'reconoceComercio', pregunta: `¿Le compraste algo a ${comercioPrincipal(caso.cobro)}?` });
  return faltan;
}

export const moduloCobro: ModuloTipo = {
  /** Gancho común (PR #86): relato escrito, respuestas y transcripción del audio, antes de guardar o de cualquier prompt. */
  sanearTextoPersona: taparDatos,
  tipo: 'cobro',
  // §5: la captura se borra al cerrar la corrida, también si falla (EV-91), y nunca se adjunta al correo (EV-92).
  conservaImagen: false,
  adjuntaImagen: false,
  datosFaltantes: datosFaltantesCobro,
  procesar: procesarCobro,
  validarCarta: validarCartaCobro,
  cartaDePlantilla: cartaCobro,
  documento(caso, carta) {
    const cobro = caso.cobro;
    if (!cobro) throw new ErrorReclamo('ESTADO_INVALIDO');
    const filas = filasDeContexto(cobro);
    return {
      titulo: cobro.via === 'banco' ? 'Solicitud de aclaración' : 'Reclamo por cobro indebido',
      tituloDatos: 'CARGOS DEL ESTADO DE CUENTA',
      filas: ([
        ...filas.map((m, i): [string, string] => [`Cargo ${i + 1}`, `${cobro.anioSupuesto ? fechaSinAnio(m.fecha) : fechaLarga(m.fecha)} · ${m.comercio} · ${montoConMoneda(m.monto, m.moneda)}`]),
        ['Monto reclamado', montoConMoneda(cobro.montoReclamado, 'MXN')],
        ...(cobro.fechaCorte ? [['Fecha de corte', fechaLarga(cobro.fechaCorte)] as [string, string]] : []),
      ] as [string, string][]).slice(0, 8),
      parrafos: parrafosCarta(carta),
    };
  },
  avisos: avisosCobro,
  resumen(caso, urlBase): ResumenCaso {
    const r = resumenDefecto(caso, urlBase);
    return caso.estado === 'error' && caso.cobro && datosFaltantesCobro(caso).length
      ? { ...r, estadoTexto: 'Falta que elijas el cobro' } : r;
  },
  escalamiento: escalamientoCobro,
};

