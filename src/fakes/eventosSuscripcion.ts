// Secuencia de ejemplo del módulo «Cancela a tiempo» (docs/spec/suscripciones/02-agentes-y-contratos.md, sección 10).
// Usa `EventoCaso` sin cambios. El único `caso.estado` es `procesando`; el cierre agrega solo `caso.listo`.
import type { Aviso, DatosSuscripcion, EventoNuevo, Fecha } from '@/contracts';
import { fechaSinAnio, hoyEn, montoConMoneda } from '@/lib/fechas';
import { HOY_DEMO } from './casoEjemplo';
import { CANAL_CANCELACION, URL_AYUDA_CINE_DEMO, datosEjemplo, instanteRealAviso } from './suscripcionEjemplo';

const diaDelMes = (fecha: Fecha) => String(Number(fecha.slice(8, 10)));
const mesCorto = (fecha: Fecha) => fechaSinAnio(fecha).replace(/^(\d+) de (\w{3})\w*$/, '$1 $2');

export type OpcionesEventosSuscripcion = {
  hoy?: Fecha;
  datos?: DatosSuscripcion;
  /** Para decir el día del aviso que de verdad quedó guardado. Sin él, el día anterior al cobro. */
  aviso?: Pick<Aviso, 'instante'> | null;
};

export function eventosSuscripcionEjemplo(o: OpcionesEventosSuscripcion = {}): EventoNuevo[] {
  const hoy = o.hoy ?? HOY_DEMO;
  const datos = o.datos ?? datosEjemplo(hoy);
  const canal = CANAL_CANCELACION;
  const diaAviso = hoyEn('MX', new Date(o.aviso?.instante ?? instanteRealAviso(datos.fechaCobro)));
  const calculo = datos.fechaCobroOrigen === 'persona'
    ? `Fecha que indicaste: te cobran el ${fechaSinAnio(datos.fechaCobro)}.`
    : `${fechaSinAnio(datos.fechaInicio ?? hoy)} + ${datos.diasPrueba ?? 7} días: te cobran el ${diaDelMes(datos.fechaCobro)}.`;

  return [
    { tipo: 'caso.estado', estado: 'procesando' },
    { tipo: 'agente.inicio', agente: 'lector', texto: 'Leyendo tu correo de bienvenida' },
    { tipo: 'agente.paso', agente: 'lector', texto: 'Buscando el servicio, el monto y la fecha del cobro', herramienta: 'ver_imagen', enlace: null },
    {
      tipo: 'agente.resultado', agente: 'lector', texto: 'Correo leído',
      datos: [
        { etiqueta: 'Servicio', valor: datos.servicio },
        { etiqueta: 'Plan', valor: datos.plan ?? 'sin plan' },
        { etiqueta: 'Cobro', valor: datos.monto !== null ? montoConMoneda(datos.monto, 'MXN') : 'sin monto' },
        { etiqueta: 'Prueba', valor: `${datos.diasPrueba ?? 7} días desde el ${mesCorto(datos.fechaInicio ?? hoy)}` },
      ],
    },
    { tipo: 'agente.mensaje', de: 'coordinador', para: 'detective', texto: `${calculo} Necesito la página para cancelar ${datos.servicio}.` },
    { tipo: 'agente.inicio', agente: 'detective', texto: 'Buscando dónde se cancela' },
    { tipo: 'agente.paso', agente: 'detective', texto: 'Revisando nuestro directorio de servicios', herramienta: 'directorio', enlace: null },
    { tipo: 'agente.paso', agente: 'detective', texto: `Abriendo la página de ayuda de ${datos.servicio}`, herramienta: 'leer_pagina', enlace: URL_AYUDA_CINE_DEMO },
    {
      tipo: 'agente.resultado', agente: 'detective', texto: 'Encontré dónde se cancela',
      datos: [
        { etiqueta: 'Página', valor: '…/demo/cine-demo/cancelar' },
        { etiqueta: 'Pasos', valor: `${canal.pasos.length}, confirmados` },
        { etiqueta: 'Descarté', valor: '«Pausar membresía»' },
        { etiqueta: 'Rótulo', valor: 'Servicio de demostración' },
      ],
    },
    {
      tipo: 'agente.mensaje', de: 'coordinador', para: 'redactor',
      texto: `Cobro el ${fechaSinAnio(datos.fechaCobro)}. Aviso el ${diaDelMes(diaAviso)}. Se cancela en la página de ayuda.`,
    },
    { tipo: 'agente.inicio', agente: 'redactor', texto: 'Armando tu solicitud' },
    { tipo: 'agente.paso', agente: 'redactor', texto: 'Usando la solicitud estándar con tus datos', herramienta: 'escribir', enlace: null },
    { tipo: 'agente.resultado', agente: 'redactor', texto: 'Solicitud lista', datos: [{ etiqueta: 'Rótulo', valor: 'Solicitud estándar' }] },
    { tipo: 'agente.inicio', agente: 'revisor', texto: 'Comprobando los datos' },
    { tipo: 'agente.paso', agente: 'revisor', texto: 'Comparando servicio, monto y fecha con tu captura', herramienta: 'validar', enlace: null },
    {
      tipo: 'agente.resultado', agente: 'revisor', texto: 'Solicitud aprobada',
      datos: [
        { etiqueta: 'Datos', valor: 'coinciden con tu captura' },
        { etiqueta: 'Pago', valor: 'Sin datos de pago' },
        { etiqueta: 'Rótulo', valor: 'Por reglas' },
      ],
    },
    { tipo: 'caso.listo' },
  ];
}
