// Secuencia de ejemplo del caso de México (docs/spec/06-api-y-contratos.md, sección 2).
import type { EventoNuevo, Fecha } from '@/contracts';
import { diasEntre, fechaCorta } from '@/lib/fechas';
import { FECHA_LIMITE, HOY_DEMO } from './casoEjemplo';

export function eventosEjemplo(hoy: Fecha = HOY_DEMO): EventoNuevo[] {
  const quedan = diasEntre(hoy, FECHA_LIMITE);
  return [
    { tipo: 'caso.estado', estado: 'procesando' },
    { tipo: 'agente.inicio', agente: 'lector', texto: 'Leyendo tu ticket' },
    { tipo: 'agente.inicio', agente: 'escucha', texto: 'Entendiendo lo que contaste' },
    { tipo: 'agente.paso', agente: 'lector', texto: 'Buscando la tienda, la fecha y el monto', herramienta: 'ver_imagen', enlace: null },
    {
      tipo: 'agente.resultado', agente: 'lector', texto: 'Ticket leído',
      datos: [
        { etiqueta: 'Tienda', valor: 'Coppel' },
        { etiqueta: 'Fecha', valor: '21 nov 2026' },
        { etiqueta: 'Total', valor: '$8,999.00 MXN' },
      ],
    },
    {
      tipo: 'agente.resultado', agente: 'escucha', texto: 'Entendí tu problema',
      datos: [
        { etiqueta: 'Problema', valor: 'no enciende' },
        { etiqueta: 'Pides', valor: 'cambio' },
      ],
    },
    { tipo: 'agente.mensaje', de: 'coordinador', para: 'derechos', texto: "Pantalla 55'', $8,999.00, comprada el 21 de noviembre en Coppel. Recibida el 23." },
    { tipo: 'agente.mensaje', de: 'coordinador', para: 'detective', texto: 'Necesito el canal oficial de reclamos de Coppel.' },
    { tipo: 'agente.inicio', agente: 'derechos', texto: 'Revisando qué dice la ley' },
    { tipo: 'agente.inicio', agente: 'detective', texto: 'Buscando dónde reclamar' },
    { tipo: 'agente.paso', agente: 'derechos', texto: 'Consultando la Ley Federal de Protección al Consumidor', herramienta: 'consultar_ley', enlace: null },
    { tipo: 'agente.paso', agente: 'detective', texto: 'Buscando en coppel.com: atención a clientes', herramienta: 'buscar_web', enlace: null },
    { tipo: 'agente.paso', agente: 'derechos', texto: 'Calculando el plazo desde el 23 de noviembre', herramienta: 'calcular_plazo', enlace: null },
    { tipo: 'agente.paso', agente: 'detective', texto: 'Abriendo centrodeayuda.coppel.com', herramienta: 'leer_pagina', enlace: 'https://centrodeayuda.coppel.com/s/' },
    {
      tipo: 'agente.resultado', agente: 'derechos', texto: 'Estás dentro del plazo',
      datos: [
        { etiqueta: 'Norma', valor: 'arts. 82, 92 y 93 LFPC' },
        { etiqueta: 'Límite', valor: fechaCorta(FECHA_LIMITE) },
        { etiqueta: 'Quedan', valor: `${quedan} días` },
      ],
    },
    {
      tipo: 'agente.resultado', agente: 'detective', texto: 'Encontré el canal oficial',
      datos: [
        { etiqueta: 'Correo', valor: 'atencion@coppel.com' },
        { etiqueta: 'Fuente', valor: 'centrodeayuda.coppel.com' },
      ],
    },
    { tipo: 'agente.mensaje', de: 'derechos', para: 'redactor', texto: 'Puede pedir cambio o devolución. Cita los artículos 82, 92 y 93.' },
    { tipo: 'agente.inicio', agente: 'redactor', texto: 'Escribiendo tu carta' },
    { tipo: 'agente.resultado', agente: 'redactor', texto: 'Carta lista', datos: [] },
    { tipo: 'agente.inicio', agente: 'revisor', texto: 'Revisando el tono y los datos' },
    { tipo: 'agente.paso', agente: 'revisor', texto: 'Comparando monto, fecha y citas con tu ticket y la ley', herramienta: 'validar', enlace: null },
    {
      tipo: 'agente.resultado', agente: 'revisor', texto: 'Carta aprobada',
      datos: [
        { etiqueta: 'Tono', valor: 'respetuoso' },
        { etiqueta: 'Datos', valor: 'coinciden con el ticket' },
        { etiqueta: 'Citas', valor: 'verificadas' },
      ],
    },
    { tipo: 'caso.estado', estado: 'listo_para_aprobar' },
    { tipo: 'caso.listo' },
  ];
}
