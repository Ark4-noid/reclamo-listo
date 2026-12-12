'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ClipboardList, FileText, FlaskConical, PenLine, Scale, Send } from 'lucide-react';
import { avisoLegalDe, conMayuscula, destinatarioDe, type Caso, type Pais, type Persona } from '@/contracts';
import { fechaLarga, fechaSinAnio, monto } from '@/lib/fechas';
import { AccionAprobar } from './aprobacion/AccionAprobar';
import { AlAprobar } from './aprobacion/AlAprobar';
import { CARTA_CAMBIO, EditorCarta } from './aprobacion/EditorCarta';
import { PaisSinCerteza } from './aprobacion/PaisSinCerteza';
import { Plegable } from './aprobacion/Plegable';
import {
  BORRADOR_VACIO, bloqueoAprobar, faltantesPersona, firmaDe, paisDelCaso, paisSinCerteza, personaDe, pidePersona,
  textoFalta, versionEsperadaDatos, type BorradorPersona,
} from './aprobacion/reglasAprobacion';
import { TarjetaTuTurno } from './aprobacion/TarjetaTuTurno';
import { TarjetaVeredicto, hayVeredicto } from './aprobacion/TarjetaVeredicto';
import { TituloPantalla } from './caso/TituloPantalla';
import { useEsEscritorio } from './caso/useEsEscritorio';
import { BloqueCanal } from './BloqueCanal';
import { BloqueLey } from './BloqueLey';
import { guardarPersona, olvidarPersona } from './borrador';
import { borradorInicial } from './aprobacion/useBorradorPersona';
import { ErrorApi, completarDatos, editarCarta, leerCaso, urlPdf } from './clienteApi';
import { HojaCarta } from './HojaCarta';
import { fechaRecordatorio as diaRecordatorio } from './recordatorio';
import { ResumenHechos } from './ResumenHechos';
import { SIN_CONEXION, tuComprobante } from './textos';
import { Boton } from './ui/Boton';
import { clasesBoton } from './ui/clasesBoton';
import type { EstadoEnvio } from './useCaso';

type Props = {
  caso: Caso;
  /** Fecha del recordatorio que prevé el servidor; null si no la entrega. */
  seguimientoPrevisto: string | null;
  envio: EstadoEnvio;
  /** `persona` va solo si el caso no la trae (se pidió aquí). */
  onAprobar: (persona?: Persona) => void;
  /** El servidor devolvió el caso cambiado (país o carta editada): la página lo muestra y sigue la corrida si la hay. */
  onCasoActualizado: (caso: Caso) => void;
  /**
   * Ranura de cada tipo de caso (vuelo, cobro, plazos: cortes C7, C8 y C9): la cifra o el contenido propio.
   * En celular va arriba de la carta; en escritorio, arriba del panel derecho. El caso `defecto` no la usa.
   */
  contenidoTipo?: ReactNode;
  /** Contenido de «Lo que entendimos» para un tipo de caso. Por defecto, el resumen de la compra. */
  hechosTipo?: ReactNode;
  /** El documento del tipo de caso («pase de abordar») en el sello de la carta y en la nota. Por defecto, ticket o boleta. */
  documentoTipo?: string;
  /**
   * «Editar la carta». Apagada por defecto: PUT /api/casos/:id/carta aún no está en main. Con false no se dibuja el
   * botón ni se monta el editor. Cuando la ruta llegue, PantallaCaso la enciende.
   */
  edicionCarta?: boolean;
  /** Nombre y correo escritos: los guarda el contenedor del caso para que sobrevivan si esta pantalla se desmonta. */
  borrador: BorradorPersona;
  onBorrador: (borrador: BorradorPersona) => void;
};

export function PantallaAprobacion({
  caso, seguimientoPrevisto, envio, onAprobar, onCasoActualizado, contenidoTipo, hechosTipo, documentoTipo, edicionCarta = false,
  borrador, onBorrador: setBorrador,
}: Props) {
  const escritorio = useEsEscritorio();
  const [cambiandoPais, setCambiandoPais] = useState(false);
  const [editando, setEditando] = useState(false);
  // Hay nombre o correo recordados en este navegador: se ofrece olvidarlos.
  const [recordados, setRecordados] = useState(() => {
    const guardado = borradorInicial();
    return guardado.nombre !== '' || guardado.correo !== '';
  });
  const [aviso, setAviso] = useState<string | null>(null);
  const barra = useRef<HTMLDivElement>(null);

  // Celular: la barra fija no tapa el control enfocado, tampoco con el texto ampliado (WCAG 2.4.11).
  // Se reserva su altura real como margen de desplazamiento y, al enfocar algo que queda debajo, se sube la página.
  useEffect(() => {
    const el = barra.current;
    if (escritorio || !el) return;
    const raiz = document.documentElement;
    const previo = raiz.style.scrollPaddingBottom;
    const ajustar = () => { raiz.style.scrollPaddingBottom = `${el.offsetHeight + 16}px`; };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(el);
    const alEnfocar = (evento: FocusEvent) => {
      const destino = evento.target;
      if (!(destino instanceof HTMLElement) || el.contains(destino)) return;
      requestAnimationFrame(() => {
        const tope = el.getBoundingClientRect().top - 8;
        const abajo = destino.getBoundingClientRect().bottom;
        if (abajo > tope) window.scrollBy({ top: abajo - tope });
      });
    };
    document.addEventListener('focusin', alEnfocar);
    return () => {
      observador.disconnect();
      document.removeEventListener('focusin', alEnfocar);
      raiz.style.scrollPaddingBottom = previo;
    };
  }, [escritorio]);

  const { hechos, derecho, canal, carta } = caso;
  if (!hechos || !derecho || !canal || !carta) return null;

  const pais = paisDelCaso(caso);
  const pide = pidePersona(caso);
  const faltan = pide ? faltantesPersona(borrador) : [];
  const falta = textoFalta(faltan);
  const porCorreo = canal.tipo === 'correo';
  const fallo = envio.fase === 'fallo' && envio.codigo !== 'ENVIO_EN_CURSO' && envio.codigo !== 'FALTA_PERSONA';
  const errorPersona = envio.fase === 'fallo' && envio.codigo === 'FALTA_PERSONA' ? envio.mensaje : null;
  const ocupado = envio.fase === 'enviando' || envio.fase === 'hecho' || cambiandoPais;
  const bloqueo = bloqueoAprobar({ faltan, editando, ocupado });
  const fechaRecordatorio = fechaSinAnio(diaRecordatorio(pais, seguimientoPrevisto, new Date()));

  const textoBoton = fallo ? 'Intentar de nuevo' : porCorreo ? 'Aprobar y enviar' : 'Guardar mi reclamo y descargar la carta';
  const nota = falta
    ?? (editando ? 'Guarda o cancela tus cambios para enviar.' : null)
    ?? `Enviaremos la carta con ${documentoTipo ? `tu ${documentoTipo}` : tuComprobante(pais)} adjunto. El ${fechaRecordatorio} te recordamos revisar si te respondieron.`;

  // Único camino de aprobación (botón y Enter en «Tu correo»): respeta la misma guarda que el botón.
  function aprobar() {
    if (bloqueo !== null) return;
    if (!pide) {
      onAprobar();
      return;
    }
    const persona = personaDe(borrador);
    if (!persona) return;
    guardarPersona(persona); // la próxima vez llega lleno: la aprobación es un toque
    onAprobar(persona);
  }

  async function cambiarPais(nuevo: Pais): Promise<string | null> {
    setCambiandoPais(true);
    try {
      const { caso: cambiado } = await completarDatos(caso.id, {
        respuestas: { pais: nuevo },
        versionEsperada: versionEsperadaDatos(caso),
      });
      onCasoActualizado(cambiado);
      return null;
    } catch (e) {
      if (!(e instanceof ErrorApi)) return SIN_CONEXION;
      if (e.codigo !== 'VERSION_DESACTUALIZADA' && e.codigo !== 'ESTADO_INVALIDO') return e.message;
      // Los datos del caso cambiaron (versión vieja). Se relee el caso, sin tocar lo escrito, y la persona decide.
      try {
        const { caso: actual } = await leerCaso(caso.id, 0);
        onCasoActualizado(actual);
        return 'Tu caso cambió mientras lo revisabas y ya está al día. Si aún quieres cambiar el país, vuelve a tocar el botón.';
      } catch (lectura) {
        return lectura instanceof ErrorApi ? lectura.message : SIN_CONEXION;
      }
    } finally {
      setCambiandoPais(false);
    }
  }

  async function guardarCarta(cambios: { hechos: string; peticion: string }): Promise<string | null> {
    if (!carta) return null;
    try {
      const { caso: editado } = await editarCarta(caso.id, { ...cambios, cartaVersion: carta.version });
      onCasoActualizado(editado);
      setEditando(false);
      return null;
    } catch (e) {
      if (!(e instanceof ErrorApi)) return SIN_CONEXION;
      return e.http === 409 ? CARTA_CAMBIO : e.message; // 409: versión vieja o envío ya empezado (R17)
    }
  }

  /** El editor se cierra solo si la lectura sale bien: si falla, el borrador de la carta se conserva. */
  async function recargarCarta(): Promise<string | null> {
    try {
      const { caso: actual } = await leerCaso(caso.id, 0);
      onCasoActualizado(actual);
      setEditando(false);
      return null;
    } catch (e) {
      return e instanceof ErrorApi ? e.message : SIN_CONEXION;
    }
  }

  function olvidarDatos() {
    olvidarPersona();
    setBorrador(BORRADOR_VACIO);
    setRecordados(false);
    setAviso('Borramos tu nombre y tu correo de este navegador.');
    document.getElementById('campo-nombre')?.focus();
  }

  const adjunto = documentoTipo ? `tu ${documentoTipo}` : tuComprobante(pais);
  // El veredicto y el resaltado son del caso de compra: los otros tipos traen su propio contenido (ranura).
  const veredicto = !contenidoTipo && hayVeredicto(derecho) ? <TarjetaVeredicto derecho={derecho} normas={caso.normas} /> : null;
  const resaltar = hechosTipo
    ? []
    : [fechaLarga(hechos.fechaCompra), ...(hechos.precio !== null ? [monto(hechos.precio, hechos.moneda)] : [])];

  const accion = (
    <AccionAprobar
      envio={envio}
      texto={textoBoton}
      deshabilitado={bloqueo !== null}
      nota={nota}
      onAprobar={aprobar}
      secundario={edicionCarta ? (
        <Boton variante="secundario" onClick={() => setEditando(true)} disabled={editando || ocupado} aria-expanded={editando}>
          <PenLine aria-hidden strokeWidth={2} />
          Editar la carta
        </Boton>
      ) : undefined}
    />
  );
  const alAprobar = porCorreo ? <AlAprobar adjunto={adjunto} recordatorio={fechaRecordatorio} /> : null;

  const loQueEntendimos = (
    <Plegable id="titulo-hechos" titulo="Lo que entendimos" icono={ClipboardList} plegado={!escritorio}>
      {hechosTipo ?? <ResumenHechos hechos={hechos} />}
    </Plegable>
  );

  const tuTurno = (
    <TarjetaTuTurno
      borrador={pide ? borrador : null}
      personaDelCaso={caso.persona}
      pais={pais}
      quienResponde={`${conMayuscula(destinatarioDe(caso.tipo))} te responde aquí`}
      errorPersona={errorPersona}
      onCambiar={b => {
        setBorrador(b);
        setAviso(null);
      }}
      onListo={aprobar}
      onOlvidar={recordados ? olvidarDatos : undefined}
      aviso={aviso}
    >
      {escritorio && accion}
    </TarjetaTuTurno>
  );

  // Escritorio: «Te toca a ti» abre el panel fijo, así el botón se ve sin scroll (EV-21) aunque el panel
  // sea más alto que la ventana. Celular: los campos van al final y el botón, en la barra fija de abajo.
  const panel = (
    <>
      {escritorio && tuTurno}
      {escritorio && alAprobar}
      {escritorio && veredicto}
      {loQueEntendimos}
      <Plegable id="titulo-ley" titulo="Lo que dice la ley" icono={Scale} plegado={!escritorio}>
        <BloqueLey derecho={derecho} normas={caso.normas} pais={pais} sinExplicacion={veredicto !== null} />
      </Plegable>
      <Plegable id="titulo-canal" titulo="A dónde va" icono={Send} plegado>
        <BloqueCanal canal={canal} tienda={hechos.tienda} tipo={caso.tipo} />
      </Plegable>
      {!escritorio && tuTurno}
      {!escritorio && alAprobar}
      <p className="text-[14px] text-muted">
        <FlaskConical aria-hidden className="mr-1.5 inline-block size-4 align-[-3px]" strokeWidth={2} />
        <span className="font-semibold">Modo demostración:</span> el correo se envía a un buzón de prueba, no a {destinatarioDe(caso.tipo)}.
      </p>
      <p className="text-[14px] text-muted">{avisoLegalDe(caso.tipo)}</p>
    </>
  );

  return (
    <div className="flex animate-aparecer flex-col gap-5 lg:gap-6">
      <TituloPantalla
        destacada="lista"
        bajada={escritorio
          ? (pide ? 'Lee la carta. Si está bien, pon tu nombre y tu correo y la enviamos.' : 'Lee la carta. Si está bien, la enviamos.')
          : <span className="break-words">{hechos.producto} · {hechos.tienda}{hechos.precio !== null && <> · {monto(hechos.precio, hechos.moneda)}</>}</span>}
      >
        Tu carta está lista.
      </TituloPantalla>

      {paisSinCerteza(caso) && <PaisSinCerteza pais={pais} onCambiar={cambiarPais} deshabilitado={ocupado} />}

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-7">
          {!escritorio && contenidoTipo}
          {!escritorio && veredicto}
          <HojaCarta carta={carta} firma={firmaDe(caso, borrador)} pais={pais} documento={documentoTipo} resaltar={resaltar} />
          <a href={urlPdf(caso.id)} target="_blank" rel="noopener noreferrer" className={clasesBoton({ variante: 'fantasma', className: 'self-start' })}>
            <FileText aria-hidden strokeWidth={2} />
            Ver PDF
          </a>
          {edicionCarta && editando && (
            <EditorCarta carta={carta} onGuardar={guardarCarta} onCancelar={() => setEditando(false)} onRecargar={recargarCarta} />
          )}
          {!escritorio && panel}
        </div>

        {escritorio && (
          <div className="sticky top-6 flex min-w-0 flex-col gap-4 lg:col-span-5">
            {contenidoTipo}
            {panel}
          </div>
        )}
      </div>

      {!escritorio && (
        <div ref={barra} data-barra-accion className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-surface px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:-mx-6 md:px-6">
          {accion}
        </div>
      )}
    </div>
  );
}
