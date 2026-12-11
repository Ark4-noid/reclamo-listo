// ARCHIVO GENERADO por scripts/generar-panel-plazos.ts desde src/services/plazos. No lo edites a mano.
// Una prueba (tests/panel-plazos/igualdad.test.ts) falla si difiere del núcleo o de la tabla de normas.
// src/lib/fechas.ts
var MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre"
];
var MS_DIA = 864e5;
function partes(fecha) {
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!r) throw new Error(`Fecha inválida: ${fecha}`);
  return { a: Number(r[1]), m: Number(r[2]), d: Number(r[3]) };
}
function aUtc(fecha) {
  const { a, m, d } = partes(fecha);
  return Date.UTC(a, m - 1, d);
}
function deUtc(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
function diasDelMes(a, m) {
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}
function sumarDias(fecha, dias) {
  return deUtc(aUtc(fecha) + dias * MS_DIA);
}
function sumarDiasHabiles(fecha, dias) {
  let ms = aUtc(fecha);
  let faltan = dias;
  while (faltan > 0) {
    ms += MS_DIA;
    const diaSemana = new Date(ms).getUTCDay();
    if (diaSemana !== 0 && diaSemana !== 6) faltan -= 1;
  }
  return deUtc(ms);
}
function sumarMeses(fecha, meses) {
  const { a, m, d } = partes(fecha);
  const indice = a * 12 + (m - 1) + meses;
  const anio = Math.floor(indice / 12);
  const mes = (indice % 12 + 12) % 12 + 1;
  const dia = Math.min(d, diasDelMes(anio, mes));
  return deUtc(Date.UTC(anio, mes - 1, dia));
}
function diasEntre(desde, hasta) {
  return Math.round((aUtc(hasta) - aUtc(desde)) / MS_DIA);
}
function fechaLarga(fecha) {
  const { a, m, d } = partes(fecha);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}
function agrupar(entero, separador) {
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, separador);
}
function monto(valor, moneda) {
  if (moneda === "CLP") return `$${agrupar(String(Math.round(valor)), ".")}`;
  const [entero = "0", decimales = "00"] = valor.toFixed(2).split(".");
  return `$${agrupar(entero, ",")}.${decimales}`;
}
function montoConMoneda(valor, moneda) {
  return `${monto(valor, moneda)} ${moneda}`;
}

// src/services/plazos/calcular.ts
var SUPUESTO_SIN_FERIADOS = "Estimación: no contamos feriados.";
var SUPUESTO_DESDE_COMPRA = "Contamos desde la fecha de tu compra. Si lo recibiste después, tienes más días.";
var TEXTO_YA_PASO = "Este plazo ya pasó. Puede que tu garantía te cubra por más tiempo.";
var PREGUNTA_ENTREGA = "¿Qué día lo recibiste?";
var PREGUNTA_MODALIDAD = "¿Lo compraste por internet o por teléfono?";
var SUPUESTO_FECHA_DESCARTADA = "La fecha que nos diste no cuadra con la compra o con hoy: contamos desde la compra. Confírmala para afinar el plazo.";
var DIAS_POR_VENCER = {
  retracto: 3,
  reclamo_directo: 15,
  garantia_legal: 15,
  garantia_ofrecida: 15
};
var FECHA = /^\d{4}-\d{2}-\d{2}$/;
function fechaValida(f) {
  if (!FECHA.test(f)) return false;
  const d = /* @__PURE__ */ new Date(`${f}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === f;
}
function baseRevocacion(e) {
  const { fechaEntrega: entrega, fechaFirma: firma } = e;
  if (entrega && firma) {
    return firma > entrega ? { desde: firma, base: "firma", confirmada: true } : { desde: entrega, base: "entrega", confirmada: true };
  }
  if (entrega) return { desde: entrega, base: "entrega", confirmada: true };
  if (firma) return { desde: firma, base: "firma", confirmada: true };
  return { desde: e.fechaCompra, base: "compra", confirmada: false };
}
function baseRecepcion(e) {
  return e.fechaEntrega ? { desde: e.fechaEntrega, base: "entrega", confirmada: true } : { desde: e.fechaCompra, base: "compra", confirmada: false };
}
function armar(a, hoy) {
  const diasRestantes = diasEntre(hoy, a.vence);
  const esEstimacion = a.certeza !== "confirmada" || a.diasHabilesSinFeriados;
  let estado;
  if (diasRestantes < 0) estado = esEstimacion ? "pudo_terminar" : "vencido";
  else if (diasRestantes <= DIAS_POR_VENCER[a.id]) estado = "por_vencer";
  else estado = "vigente";
  const fecha = fechaLarga(a.vence);
  let textoFecha;
  if (estado === "vencido") textoFecha = TEXTO_YA_PASO;
  else if (estado === "pudo_terminar") textoFecha = `Según nuestra estimación, este plazo pudo terminar el ${fecha}.`;
  else if (a.certeza === "minimo_legal") textoFecha = `Al menos hasta el ${fecha}`;
  else if (esEstimacion) textoFecha = `Hasta el ${fecha} (estimación)`;
  else textoFecha = `Hasta el ${fecha}`;
  return {
    id: a.id,
    titulo: a.titulo,
    vence: a.vence,
    desde: a.base.desde,
    base: a.base.base,
    baseUsada: a.base.base === "compra" ? "compra" : "entrega",
    certeza: a.certeza,
    estado,
    diasRestantes,
    diasHabilesSinFeriados: a.diasHabilesSinFeriados,
    accionDisponible: estado !== "vencido",
    textoFecha,
    pregunta: a.pregunta,
    norma: a.norma.id,
    cita: a.norma.cita,
    fuenteUrl: a.norma.fuenteUrl,
    supuestos: a.supuestos.slice(0, 3),
    avisoEl: null
  };
}
function sinFecha(id, titulo, norma2, estado, supuestos, pregunta) {
  return {
    id,
    titulo,
    vence: null,
    desde: null,
    base: null,
    baseUsada: "compra",
    certeza: "estimada",
    estado,
    diasRestantes: null,
    diasHabilesSinFeriados: false,
    accionDisponible: false,
    textoFecha: null,
    pregunta,
    norma: norma2.id,
    cita: norma2.cita,
    fuenteUrl: norma2.fuenteUrl,
    supuestos: supuestos.slice(0, 3),
    avisoEl: null
  };
}
var DIAS_HABILES_REVOCACION = 5;
var MESES_RECLAMO_DIRECTO = 2;
var DIAS_GARANTIA_MINIMA = 90;
var reglaMexico = (e, hoy, normas) => {
  const plazos = [];
  const art56 = normas("mx-art56");
  const tituloRetracto = "Arrepentirte de la compra";
  if (e.modalidad === "presencial") {
    plazos.push(sinFecha(
      "retracto",
      tituloRetracto,
      art56,
      "no_aplica",
      ["Compraste en la tienda: la revocación es para compras a distancia."],
      null
    ));
  } else if (e.modalidad === "desconocida") {
    plazos.push(sinFecha("retracto", tituloRetracto, art56, "falta_dato", [], PREGUNTA_MODALIDAD));
  } else {
    const base = baseRevocacion(e);
    const supuestos = [SUPUESTO_SIN_FERIADOS];
    if (!base.confirmada) supuestos.push(SUPUESTO_DESDE_COMPRA);
    if (e.tipo === "servicio") {
      supuestos.push("En servicios no aplica si se prestan a diez días hábiles o menos de la orden de compra.");
    }
    plazos.push(armar({
      id: "retracto",
      titulo: tituloRetracto,
      norma: art56,
      vence: sumarDiasHabiles(base.desde, DIAS_HABILES_REVOCACION),
      base,
      certeza: base.confirmada ? "confirmada" : "estimada",
      diasHabilesSinFeriados: true,
      supuestos,
      pregunta: base.confirmada ? null : PREGUNTA_ENTREGA
    }, hoy));
  }
  const art93 = normas("mx-art93");
  if (e.tipo === "servicio") {
    plazos.push(sinFecha(
      "reclamo_directo",
      "Reclamar si falla",
      art93,
      "no_aplica",
      ["La reclamación del artículo 93 se cuenta desde que recibes un producto."],
      null
    ));
  } else {
    const base = baseRecepcion(e);
    plazos.push(armar({
      id: "reclamo_directo",
      titulo: "Reclamar si falla",
      norma: art93,
      vence: sumarMeses(base.desde, MESES_RECLAMO_DIRECTO),
      base,
      certeza: base.confirmada ? "confirmada" : "estimada",
      diasHabilesSinFeriados: false,
      supuestos: base.confirmada ? [] : [SUPUESTO_DESDE_COMPRA],
      pregunta: base.confirmada ? null : PREGUNTA_ENTREGA
    }, hoy));
  }
  const conDuracion = e.garantiaMeses != null && e.garantiaMeses > 0;
  if (conDuracion || e.ofrecidoConGarantia) {
    const art77 = normas("mx-art77");
    const base = baseRecepcion(e);
    const minimo = sumarDias(base.desde, DIAS_GARANTIA_MINIMA);
    const real = conDuracion ? sumarMeses(base.desde, e.garantiaMeses) : null;
    const usaReal = real !== null && real >= minimo;
    const supuestos = [];
    if (!usaReal) supuestos.push("Es el mínimo que fija la ley: tu garantía puede durar más. Revisa la póliza.");
    if (!base.confirmada) supuestos.push(SUPUESTO_DESDE_COMPRA);
    plazos.push(armar({
      id: "garantia_ofrecida",
      titulo: "Garantía del producto",
      norma: art77,
      vence: usaReal ? real : minimo,
      base,
      certeza: !usaReal ? "minimo_legal" : base.confirmada ? "confirmada" : "estimada",
      diasHabilesSinFeriados: false,
      supuestos,
      pregunta: base.confirmada ? null : PREGUNTA_ENTREGA
    }, hoy));
  }
  return plazos;
};
var REGLAS = {
  MX: reglaMexico,
  CL: null
};
function pasosChile(normas) {
  const paso = (texto, id) => {
    if (!id) return { texto, norma: null, cita: null, fuenteUrl: null };
    const n = normas(id);
    return { texto, norma: n.id, cita: n.cita, fuenteUrl: n.fuenteUrl };
  };
  return [
    paso("Guarda tu boleta y el comprobante de despacho o de recepción del producto.", null),
    paso(
      "Si compraste a distancia, puede que tengas derecho a retractarte: el plazo se cuenta desde que recibes el producto y hay productos excluidos.",
      "cl-art3bis"
    ),
    paso(
      "Si el producto falla, la garantía legal te deja elegir entre reparación, cambio o devolución de lo pagado.",
      "cl-art20"
    ),
    paso(
      "Ese derecho se ejerce ante el vendedor dentro de un plazo que se cuenta desde que recibiste el producto.",
      "cl-art21"
    ),
    paso("Escribe primero a la tienda. Si no responde, puedes hacer un reclamo ante el SERNAC.", null)
  ];
}
var PASOS_GENERALES = {
  MX: () => [],
  CL: pasosChile
};
var PAISES_CON_FECHAS_POR_DEFECTO = ["MX"];
var PAISES_PLAZOS = ["MX", "CL"];
function esPais(valor) {
  return typeof valor === "string" && PAISES_PLAZOS.includes(valor) && Object.hasOwn(REGLAS, valor) && Object.hasOwn(PASOS_GENERALES, valor);
}
function conError(pais, error) {
  return { pais, fechasCalculadas: false, plazos: [], pasos: [], error, fechasDescartadas: [] };
}
function revisar(e, hoy) {
  if (!esPais(e.pais)) {
    return { error: { codigo: "PAIS_NO_VALIDO", campo: "pais", mensaje: "El país debe ser MX o CL." } };
  }
  for (const campo of ["fechaCompra", "fechaEntrega", "fechaFirma"]) {
    const f = e[campo];
    if (campo !== "fechaCompra" && f == null) continue;
    if (typeof f !== "string" || !fechaValida(f)) {
      return { error: { codigo: "FECHA_INVALIDA", campo, mensaje: `${campo} debe ser una fecha AAAA-MM-DD válida.` } };
    }
  }
  if (e.fechaCompra > hoy) {
    return { error: { codigo: "FECHA_FUTURA", campo: "fechaCompra", mensaje: "La fecha de compra no puede ser posterior a hoy." } };
  }
  if (e.garantiaMeses != null && (!Number.isInteger(e.garantiaMeses) || e.garantiaMeses < 0 || e.garantiaMeses > 240)) {
    return { error: { codigo: "DATO_INVALIDO", campo: "garantiaMeses", mensaje: "garantiaMeses debe ser un entero entre 0 y 240." } };
  }
  const descartadas = [];
  const entrega = e.fechaEntrega && (e.fechaEntrega < e.fechaCompra || e.fechaEntrega > hoy) ? null : e.fechaEntrega;
  if (e.fechaEntrega && !entrega) descartadas.push("fechaEntrega");
  const firma = e.fechaFirma && e.fechaFirma > hoy ? null : e.fechaFirma;
  if (e.fechaFirma && !firma) descartadas.push("fechaFirma");
  return { error: null, limpia: { ...e, fechaEntrega: entrega ?? null, fechaFirma: firma ?? null }, descartadas };
}
function calcularPlazos(entrada, hoy, contexto) {
  if (!fechaValida(hoy)) throw new Error(`calcularPlazos: hoy inválido (${hoy})`);
  const revision = revisar(entrada, hoy);
  if (revision.error) return conError(esPais(entrada.pais) ? entrada.pais : null, revision.error);
  const { limpia: e, descartadas } = revision;
  const buscar = (id) => {
    const n = contexto.normas.find((x) => x.id === id);
    if (!n) throw new Error(`calcularPlazos: falta la norma ${id} en la tabla`);
    if (n.pais !== e.pais) throw new Error(`calcularPlazos: la norma ${id} es de otro país`);
    return n;
  };
  const encendidos = contexto.paisesConFechas ?? PAISES_CON_FECHAS_POR_DEFECTO;
  const regla = REGLAS[e.pais];
  if (!regla || !encendidos.includes(e.pais)) {
    return {
      pais: e.pais,
      fechasCalculadas: false,
      plazos: [],
      pasos: PASOS_GENERALES[e.pais](buscar),
      error: null,
      fechasDescartadas: descartadas
    };
  }
  let plazos = regla(e, hoy, buscar);
  if (descartadas.length > 0) {
    plazos = plazos.map((p) => p.base !== "compra" ? p : {
      ...p,
      supuestos: [...p.supuestos.filter((x) => x !== SUPUESTO_DESDE_COMPRA), SUPUESTO_FECHA_DESCARTADA].slice(0, 3),
      pregunta: p.pregunta ?? PREGUNTA_ENTREGA
    });
  }
  return { pais: e.pais, fechasCalculadas: true, plazos, pasos: [], error: null, fechasDescartadas: descartadas };
}
var NORMAS_REQUERIDAS = {
  MX: ["mx-art56", "mx-art93", "mx-art77"],
  CL: ["cl-art3bis", "cl-art20", "cl-art21"]
};

// src/legal/base.mx.ts
var LFPC = "Ley Federal de Protección al Consumidor";
var FUENTE_LFPC = "https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf";
var VERIFICADO_EL = "2026-12-10";
function norma(datos) {
  return {
    pais: "MX",
    ley: LFPC,
    cita: `${datos.articulo} de la ${LFPC}`,
    requiere: null,
    fuenteUrl: FUENTE_LFPC,
    verificadoEl: VERIFICADO_EL,
    ...datos
  };
}
var BASE_MX = [
  norma({
    id: "mx-art82",
    articulo: "artículo 82",
    resumen: "Si el producto tiene defectos o vicios ocultos que lo hacen impropio para su uso habitual, el consumidor puede optar por la restitución del bien o de lo pagado, la rescisión o la reducción del precio.",
    escenarios: ["dentro_de_plazo", "revisar_garantia"],
    cuandoUsar: "Norma principal cuando el producto no funciona o tiene un defecto."
  }),
  norma({
    id: "mx-art92",
    articulo: "artículo 92",
    resumen: "El consumidor tiene derecho a la reposición del producto o a la devolución de lo pagado cuando el bien no corresponde a la calidad, marca o especificaciones ofrecidas.",
    escenarios: ["dentro_de_plazo"],
    cuandoUsar: "Junto al artículo 82, solo dentro de los dos meses siguientes a la recepción del producto."
  }),
  norma({
    id: "mx-art93",
    articulo: "artículo 93",
    resumen: "La reclamación del artículo 92 puede presentarse al vendedor, al fabricante o al importador dentro de los dos meses siguientes a la recepción del producto. El proveedor debe atenderla en un plazo de quince días.",
    escenarios: ["dentro_de_plazo"],
    cuandoUsar: "Plazo de la reclamación del artículo 92; solo junto a él. No regula las garantías ni el artículo 82."
  }),
  norma({
    id: "mx-art92ter",
    articulo: "artículo 92 TER",
    resumen: "La bonificación no puede ser menor al 20 % del precio pagado.",
    escenarios: ["dentro_de_plazo"],
    cuandoUsar: "Apoyo opcional dentro de los dos meses. Se cita el artículo; nunca se calcula un monto."
  }),
  norma({
    id: "mx-art79",
    articulo: "artículo 79",
    resumen: "Las garantías son exigibles indistintamente al productor, al importador y al distribuidor.",
    escenarios: ["revisar_garantia"],
    cuandoUsar: "Apoyo cuando se pide hacer efectiva una garantía."
  }),
  norma({
    id: "mx-art77",
    articulo: "artículo 77",
    resumen: "Cuando un bien se ofrece con garantía, esta no puede ser menor a 90 días contados desde la entrega.",
    escenarios: ["revisar_garantia"],
    cuandoUsar: "Apoyo, solo si consta que el producto se ofreció con garantía.",
    requiere: "garantia_ofrecida"
  }),
  norma({
    id: "mx-art7",
    articulo: "artículo 7",
    resumen: "El proveedor debe respetar los precios, garantías, términos y condiciones ofrecidos.",
    escenarios: ["dentro_de_plazo", "revisar_garantia"],
    cuandoUsar: "Apoyo, solo si el producto es distinto de lo ofrecido."
  })
];

// src/legal/norma-verificada.ts
var VERIFICADO_L0 = "2026-12-11";
var FUENTE_OJN_LFPC = "https://www.ordenjuridico.gob.mx/Documentos/Federal/wo120869.doc";
var leyChile = (idNorma, idParte) => `https://www.bcn.cl/leychile/navegar?idNorma=${idNorma}&idParte=${idParte}`;

// src/legal/plazos.ts
var LFPC2 = "Ley Federal de Protección al Consumidor";
var LEY_19496 = "Ley N.º 19.496";
var DFL3 = 1160403;
var NORMAS_PLAZOS = [
  {
    id: "mx-art56",
    pais: "MX",
    ley: LFPC2,
    articulo: "artículo 56",
    cita: `artículo 56 de la ${LFPC2}`,
    resumen: "En las ventas a domicilio, mediatas o indirectas, el contrato se perfecciona a los cinco días hábiles desde la entrega del bien o la firma del contrato, lo último que suceda. En ese lapso el consumidor puede revocar su consentimiento sin responsabilidad, por aviso o entrega del bien por un medio fehaciente. El proveedor reintegra el precio; el flete y el seguro corren por cuenta del consumidor.",
    cuandoUsar: "Revocación de una compra hecha fuera del local del proveedor (a distancia). No aplica a perecederos recibidos y pagados de contado (art. 51) ni a servicios que se prestan a diez días hábiles o menos de la orden.",
    citaTextual: "El contrato se perfeccionará a los cinco días hábiles contados a partir de la entrega del bien o de la firma del contrato, lo último que suceda.",
    version: "Artículo reformado DOF 04-02-2004 y 11-01-2018",
    fuenteUrl: FUENTE_OJN_LFPC,
    verificadoEl: VERIFICADO_L0
  },
  {
    id: "cl-art3bis",
    pais: "CL",
    ley: LEY_19496,
    articulo: "artículo 3.º bis",
    cita: `artículo 3.º bis de la ${LEY_19496}`,
    resumen: "En contratos celebrados por medios electrónicos o a distancia, y en compras presenciales sin acceso directo al bien, el consumidor puede poner término al contrato dentro de 10 días desde que recibe el producto o, en servicios, desde que los contrata y antes de que se presten. Si el proveedor no envió la confirmación escrita del contrato, el plazo se extiende a 90 días. El proveedor devuelve lo pagado antes de 45 días desde la comunicación del retracto; en servicios, solo lo que no corresponda a servicios ya prestados.",
    cuandoUsar: "Retracto de una compra a distancia o presencial sin acceso directo al bien. No procede si el bien se deterioró por hecho imputable al consumidor, ni en los bienes y servicios excluidos (ver salvedades).",
    citaTextual: "De no ser así, el plazo se extenderá a noventa días.",
    version: "DFL 3 (2019), última versión desde 11-07-2025 (Ley 21.755); art. 3.º bis reformado por Ley 21.398, D.O. 24-12-2021",
    salvedades: [
      "Servicios: el retracto se ejerce antes de la prestación; la devolución excluye lo ya prestado.",
      "Servicios: el proveedor puede excluir el retracto si lo informó de forma inequívoca, destacada y fácilmente accesible antes de contratar y pagar.",
      "Bienes excluidos: los que por su naturaleza no se pueden devolver, se deterioran o caducan con rapidez, se confeccionaron según especificaciones del consumidor, o son de uso personal.",
      "No procede si el bien se deterioró por hecho imputable al consumidor.",
      "Se restituyen en buen estado los elementos originales del embalaje, o su valor informado."
    ],
    fuenteUrl: leyChile(DFL3, 10239814),
    verificadoEl: VERIFICADO_L0
  },
  {
    id: "cl-art20",
    pais: "CL",
    ley: LEY_19496,
    articulo: "artículo 20",
    cita: `artículo 20 de la ${LEY_19496}`,
    resumen: "Si el producto tiene deficiencias que lo hacen no apto para su uso, no cumple lo convenido o tiene vicios ocultos, el consumidor puede optar, a su arbitrio, entre la reparación gratuita, el cambio o la devolución de lo pagado, sin perjuicio de la indemnización por los daños.",
    cuandoUsar: "Norma principal de la garantía legal en Chile.",
    citaTextual: "el consumidor tiene el derecho irrenunciable a optar, a su arbitrio, entre la reparación gratuita del bien",
    version: "DFL 3 (2019), última versión desde 11-07-2025 (Ley 21.755)",
    fuenteUrl: leyChile(DFL3, 10239857),
    verificadoEl: VERIFICADO_L0
  },
  {
    id: "cl-art21",
    pais: "CL",
    ley: LEY_19496,
    articulo: "artículo 21",
    cita: `artículo 21 de la ${LEY_19496}`,
    resumen: "Los derechos del artículo 20 se ejercen ante el vendedor dentro de los seis meses siguientes a la recepción del producto, si no se deterioró por hecho imputable al consumidor. Si se vendió con una garantía mayor, prevalece esa. En perecibles, el plazo es el impreso en el producto o, a falta de él, siete días. Para la devolución del dinero, el plazo se cuenta desde la fecha de la boleta o factura y no se suspende nunca.",
    cuandoUsar: "Plazo de la garantía legal en Chile; solo junto al artículo 20. Las bases cambian por remedio (ver salvedades).",
    citaTextual: "dentro de los seis meses siguientes a la fecha en que se haya recibido el producto",
    version: "DFL 3 (2019), última versión desde 11-07-2025; plazo de seis meses por Ley 21.398, D.O. 24-12-2021",
    salvedades: [
      "Reparación y cambio: seis meses desde la recepción del producto.",
      "Devolución del dinero: desde la fecha de la boleta o factura, sin suspensión en caso alguno.",
      "Perecibles o de uso en plazos breves: el plazo impreso en el producto o su envoltorio; si no hay, siete días.",
      "El plazo legal y el de la póliza se suspenden mientras se ejerce cualquiera de las garantías (salvo devolución).",
      "El consumidor elige libremente entre la garantía del proveedor y la garantía legal."
    ],
    fuenteUrl: leyChile(DFL3, 10239858),
    verificadoEl: VERIFICADO_L0
  }
];

// src/services/plazos/normas.ts
var DE_LA_BASE_MX = ["mx-art77", "mx-art92", "mx-art93"];
function aNormaPlazo(n) {
  return { id: n.id, pais: n.pais, ley: n.ley, articulo: n.articulo, cita: n.cita, fuenteUrl: n.fuenteUrl };
}
var NORMAS_TABLA = [
  ...NORMAS_PLAZOS.map(aNormaPlazo),
  ...DE_LA_BASE_MX.map((id) => {
    const n = BASE_MX.find((x) => x.id === id);
    if (!n) throw new Error(`normas: falta ${id} en BASE_MX`);
    return aNormaPlazo(n);
  })
];
export {
  NORMAS_REQUERIDAS,
  NORMAS_TABLA,
  TEXTO_YA_PASO,
  calcularPlazos,
  fechaLarga,
  montoConMoneda
};
