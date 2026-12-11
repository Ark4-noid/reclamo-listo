// Módulo del tipo `cobro` (C9, docs/spec/v2/08-cobros-indebidos.md). Se registra con una línea en ../index.ts.
import { ErrorReclamo, parrafosCarta, type Caso, type ResumenCaso } from '@/contracts';
import { fechaLarga, montoConMoneda } from '@/lib/fechas';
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

const base: ModuloTipo = {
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
        ...filas.map((m, i): [string, string] => [`Cargo ${i + 1}`, `${fechaLarga(m.fecha)} · ${m.comercio} · ${montoConMoneda(m.monto, m.moneda)}`]),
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

/**
 * Gancho común `sanearTextoPersona` (PR #86): el código común sanea con `taparDatos` el relato escrito y las
 * respuestas antes de guardarlos. Se añade fuera del literal para compilar con el contrato actual; en cuanto el
 * contrato declare el miembro, el registro lo lee sin más cambios.
 */
export const moduloCobro: ModuloTipo = Object.assign(base, { sanearTextoPersona: taparDatos });
