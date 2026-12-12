'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, PenLine } from 'lucide-react';
import { RELATO_MAX, RELATO_MIN } from '@/contracts';
import { GrabadorVoz } from '../GrabadorVoz';
import { guardarRelato, leerRelato } from '../borrador';
import casosKit from '../../../demo/kit/casos.json';

/** Ejemplos del kit que se ofrecen en el primer paso, para quien no tiene un documento a mano. */
const EJEMPLOS_RAPIDOS = [['compra', 'Ticket'], ['suscripcion', 'Suscripción'], ['vuelo', 'Vuelo'], ['cobro', 'Cobro']] as const;
import { ErrorApi } from '../clienteApi';
import type { NotaDeVoz } from '../grabacion';
import { ErrorFoto, TEXTO_ERROR_FOTO, reducirFoto } from '../reducirFoto';
import { TituloPantalla } from '../caso/TituloPantalla';
import { FilaEquipo } from '../marca/FilaEquipo';
import { Personaje } from '../marca/Personaje';
import { SIN_CONEXION } from '../textos';
import { BarraDeshacer } from './BarraDeshacer';
import { PreguntaTipo } from './PreguntaTipo';
import { ZonaFoto } from './ZonaFoto';
import { crearEntrada, iniciarEntrada } from './clienteEntrada';
import {
  ENTRADA_INICIAL, cuentaActiva, hayRelato, listoParaIniciar, ofrecePlazos, opcionesTipo, pideRelato,
  reducirEntrada, tipoConfirmado, vista, type AccionEntrada, type ConfigEntrada, type EstadoEntrada, type TipoElegible,
} from './motorEntrada';
import {
  AYUDA_ORDEN, BAJADA_INICIO, FORMATO_NO_LEGIBLE, FRASE_APROBACION, FRASE_CONFIANZA, NOMBRE_PAIS, POR_TIPO,
  TIPOS, TITULO_INICIO, TITULO_INICIO_DESTACADA, FRASE_ESCUCHA, ejemploRelato, FALTA_FOTO,
} from './textosEntrada';
import { CONFIANZA_EXTRA, ENLACE_EQUIPO, ROTULO_HEROE, bajadaHeroe, queTraer } from '../landing/textosLanding';
import css from './EntradaUnica.module.css';

type Props = {
  config: ConfigEntrada;
  /** Secciones de la landing (S2 a S9): solo se muestran mientras la entrada está en su primer paso. */
  children?: ReactNode;
};

const esHeic = (a: File) => /^image\/hei[cf]/i.test(a.type) || /\.(heic|heif)$/i.test(a.name);

function mensajeDe(e: unknown): string {
  if (e instanceof ErrorFoto) return TEXTO_ERROR_FOTO[e.motivo];
  if (e instanceof ErrorApi) return e.message;
  return SIN_CONEXION;
}

/**
 * Entrada única (01 §2): una sola puerta, foto más relato por voz o texto.
 * No pide nombre, correo ni país. Con nota de voz parte sola tras 3 s para deshacer (R18).
 * Libro de marca 2.0: «¿Qué te pasó hoy?», tarjeta protagonista con Escucha asomado, la foto primero, y el
 * campo de texto guardado hasta que la persona elige «Escribirlo». Sin luz detrás de la tarjeta.
 */
export function EntradaUnica({ config, children }: Props) {
  const router = useRouter();
  const reductor = useCallback((e: EstadoEntrada, a: AccionEntrada) => reducirEntrada(e, a, config), [config]);
  const [estado, despachar] = useReducer(reductor, ENTRADA_INICIAL);
  const [nota, setNota] = useState<NotaDeVoz | null>(null);
  const [miniatura, setMiniatura] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restaurado, setRestaurado] = useState(false);
  // «Escribirlo»: en el primer paso el campo aparece solo si la persona lo pide (o si ya traía un relato).
  const [escribiendo, setEscribiendo] = useState(false);
  const campoRelato = useRef<HTMLTextAreaElement>(null);
  const turno = useRef(0);
  const modo = useRef<'plazos' | undefined>(undefined);

  const tipo = tipoConfirmado(estado, config);
  const pantalla = vista(estado, config);
  const contando = cuentaActiva(estado, config);
  const listo = listoParaIniciar(estado, config);
  const opciones = useMemo(() => opcionesTipo(config), [config]);
  // Primer paso: aún no hay foto en camino. Es el héroe de la landing (direccion.md §5).
  const inicio = estado.foto.fase === 'vacia' || estado.foto.fase === 'error';
  const conLanding = children != null;
  const ancla = useRef<HTMLDivElement>(null);
  const conCampo = !inicio || escribiendo || estado.relatoEscrito !== '';

  // Al tocar «Escribirlo», el cursor queda en el campo.
  useEffect(() => {
    if (escribiendo) campoRelato.current?.focus();
  }, [escribiendo]);

  // Si la foto llegó (pegada o soltada) con la persona más abajo en la landing, la entrada vuelve a la vista.
  useEffect(() => {
    if (inicio) return;
    const zona = ancla.current;
    if (zona && zona.getBoundingClientRect().bottom < 0) window.scrollTo({ top: 0 });
  }, [inicio]);

  // El relato puede darse antes que la foto: se conserva en la pestaña (como el formulario anterior).
  useEffect(() => {
    despachar({ tipo: 'relato', texto: leerRelato() });
    setRestaurado(true);
  }, []);

  useEffect(() => () => {
    if (miniatura) URL.revokeObjectURL(miniatura);
  }, [miniatura]);

  const recibirFoto = useCallback(async (archivo: File) => {
    const mio = ++turno.current;
    setError(null);
    despachar({ tipo: 'foto_elegida', turno: mio });
    setMiniatura(archivo.type.startsWith('image/') && !esHeic(archivo) ? URL.createObjectURL(archivo) : null);
    if (esHeic(archivo)) {
      despachar({ tipo: 'foto_fallo', turno: mio, mensaje: FORMATO_NO_LEGIBLE });
      return;
    }
    try {
      const reducida = await reducirFoto(archivo);
      const { id, clasificacion } = await crearEntrada(reducida);
      despachar({ tipo: 'foto_leida', turno: mio, entradaId: id, clasificacion });
    } catch (e) {
      despachar({ tipo: 'foto_fallo', turno: mio, mensaje: mensajeDe(e) });
    }
  }, []);

  // «Probar este caso» en el kit de la guía: `?ejemplo=<id>` carga la imagen y el relato de prueba.
  useEffect(() => {
    if (!restaurado) return;
    const id = new URLSearchParams(window.location.search).get('ejemplo');
    const caso = id ? casosKit.find(c => c.id === id) : undefined;
    if (!caso) return;
    window.history.replaceState(null, '', window.location.pathname);
    setEscribiendo(true);
    despachar({ tipo: 'relato', texto: caso.relato });
    guardarRelato(caso.relato);
    void fetch(`/demo/kit/${caso.archivo}`)
      .then(r => (r.ok ? r.blob() : Promise.reject(new Error('kit'))))
      .then(blob => recibirFoto(new File([blob], caso.archivo, { type: 'image/png' })))
      .catch(() => setError('No pudimos cargar el ejemplo. Descárgalo desde la guía y súbelo.'));
  }, [restaurado, recibirFoto]);

  const cambiarNota = useCallback((n: NotaDeVoz | null) => {
    setNota(n);
    despachar({ tipo: 'nota', lista: n !== null });
  }, []);

  // Iniciar: una sola vez por cada paso a `iniciando`.
  useEffect(() => {
    if (!estado.iniciando || estado.foto.fase !== 'leida') return;
    let vigente = true;
    const texto = estado.relatoEscrito.trim();
    const datos = {
      // Con nota de voz, el texto solo acompaña si alcanza a ser un relato.
      relato: texto.length >= RELATO_MIN ? texto : undefined,
      audio: nota?.archivo,
      tipoElegido: estado.tipoElegido ?? undefined,
      modo: modo.current,
      // «Compré en México»: la corrección viaja al servidor, que decide con PAISES_HABILITADOS.
      pais: estado.paisCorregido ? ('MX' as const) : undefined,
    };
    guardarRelato(estado.relatoEscrito);
    iniciarEntrada(estado.foto.entradaId, datos)
      .then(({ url }) => {
        if (vigente) router.push(url); // el botón sigue apagado mientras se abre la página
      })
      .catch((e: unknown) => {
        if (!vigente) return;
        modo.current = undefined;
        if (e instanceof ErrorApi && e.codigo === 'ENTRADA_VENCIDA') {
          setMiniatura(null);
          despachar({ tipo: 'foto_vencida', mensaje: e.message });
          return;
        }
        setError(mensajeDe(e));
        despachar({ tipo: 'inicio_fallo' });
      });
    return () => {
      vigente = false;
    };
    // Solo al pasar a `iniciando`: lo demás se lee en ese momento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.iniciando]);

  const pedirInicio = (plazos = false) => {
    modo.current = plazos ? 'plazos' : undefined;
    setError(null);
    despachar({ tipo: 'pedir_inicio', modo: modo.current });
  };

  const subirOtra = () => {
    turno.current++;
    setMiniatura(null);
    despachar({ tipo: 'subir_otra' });
  };

  if (pantalla === 'pregunta') {
    return (
      <PreguntaTipo
        motivo="pregunta"
        opciones={opciones}
        onElegir={(t: TipoElegible) => despachar({ tipo: 'elegir_tipo', elegido: t })}
        onNinguno={() => despachar({ tipo: 'ninguno' })}
        onSubirOtra={subirOtra}
      />
    );
  }
  if (pantalla === 'no_reconocido') return <PreguntaTipo motivo="no_reconocido" onSubirOtra={subirOtra} />;
  if (pantalla === 'pais' && estado.foto.fase === 'leida' && estado.foto.clasificacion.pais) {
    return (
      <PreguntaTipo
        motivo="pais"
        pais={estado.foto.clasificacion.pais}
        origen={estado.foto.clasificacion.paisOrigen}
        onCompreEnMexico={() => despachar({ tipo: 'compre_en_mexico' })}
        onSubirOtra={subirOtra}
      />
    );
  }

  const leida = estado.foto.fase === 'leida' ? estado.foto.clasificacion : null;
  const resumen = leida ? (estado.tipoElegido ? TIPOS[estado.tipoElegido].opcion : leida.resumen) : null;
  const senales = leida
    ? [...(leida.pais ? [NOMBRE_PAIS[estado.paisCorregido ? 'MX' : leida.pais]] : []), ...leida.senales].filter((s, i, a) => a.indexOf(s) === i)
    : [];
  const textos = tipo ? POR_TIPO[tipo] : null;
  const falta = tipo && pideRelato(tipo) && !hayRelato(estado);
  const mostrarBoton = tipo !== null && !contando && estado.disparo !== 'esperando';
  const bloqueado = estado.iniciando || !restaurado;
  const titulo = textos?.titulo ?? TITULO_INICIO;
  const bajada = textos?.bajada ?? BAJADA_INICIO;

  return (
    <>
      <div className={`${css.marco} ${inicio ? css.heroe : css.app}`}>
        {inicio && <p className={css.rotulo}>{ROTULO_HEROE}</p>}
        {inicio
          ? <TituloPantalla className={`${css.titulo} ${css.tituloHeroe}`} destacada={TITULO_INICIO_DESTACADA}>{TITULO_INICIO}</TituloPantalla>
          : <TituloPantalla className={css.titulo}>{titulo}</TituloPantalla>}
        <p className={inicio ? `${css.bajada} ${css.bajadaHeroe}` : `${css.bajada} max-w-[60ch] text-lg text-pretty text-muted ${textos ? 'max-lg:hidden' : ''}`}>
          {inicio ? bajadaHeroe(config) : bajada}
        </p>
        {inicio ? (
          <p className={`${css.confianza} ${css.fraseConfianza}`}>
            <b>{FRASE_CONFIANZA}</b> {CONFIANZA_EXTRA}
          </p>
        ) : (
          <p className={`${css.confianza} flex items-start gap-2.5 font-bold ${textos ? 'max-lg:hidden' : ''}`}>
            <Lock aria-hidden className="mt-0.5 size-[22px] shrink-0 text-muted" />
            <span>
              {FRASE_CONFIANZA}
              <span className="block font-normal text-muted">{FRASE_APROBACION}</span>
            </span>
          </p>
        )}
        <QuePuedesTraer config={config} enLinea={inicio} className={css.traer} />
        {inicio && conLanding && (
          <a href="#equipo" className={`${css.bajar} ${css.enlaceBajar}`}>
            {ENLACE_EQUIPO}
          </a>
        )}

        <div id="entrada" ref={ancla} className={`${css.zona} ${inicio ? css.escenario : ''}`}>
          <section
            aria-label="Tu foto y lo que pasó"
            className={`rl-card grid grid-cols-[minmax(0,1fr)] gap-4 has-[[data-arrastrando]]:border-dashed has-[[data-arrastrando]]:border-control ${inicio ? css.tarjeta : 'p-4 lg:p-5'}`}
          >
            {inicio && (
              <>
                <Personaje agente="escucha" tam={92} className={css.asomado} />
                <p className={css.fraseEscucha}>{FRASE_ESCUCHA}</p>
              </>
            )}
            <ZonaFoto
              foto={estado.foto}
              miniatura={miniatura}
              resumen={resumen}
              senales={senales}
              onArchivo={a => void recibirFoto(a)}
              onNoEsEso={() => despachar({ tipo: 'no_es_eso' })}
              deshabilitado={estado.iniciando}
            />

            {tipo !== 'suscripcion' && (
              <div className="grid gap-2.5">
                {conCampo && <p className="rl-label" id="titulo-relato">Cuéntanos qué pasó</p>}
                <GrabadorVoz
                  variante="marca"
                  nota={nota}
                  onCambio={cambiarNota}
                  deshabilitado={estado.iniciando}
                  junto={conCampo ? undefined : (
                    <button type="button" className="rl-btn rl-btn--secondary min-h-12" onClick={() => setEscribiendo(true)} disabled={bloqueado}>
                      <PenLine aria-hidden />
                      Escribirlo
                    </button>
                  )}
                />
                {conCampo && (
                  <textarea
                    ref={campoRelato}
                    className="rl-textarea"
                    aria-labelledby="titulo-relato"
                    value={estado.relatoEscrito}
                    onChange={e => despachar({ tipo: 'relato', texto: e.target.value })}
                    onBlur={() => guardarRelato(estado.relatoEscrito)}
                    maxLength={RELATO_MAX}
                    rows={4}
                    disabled={bloqueado}
                    placeholder={ejemploRelato(tipo)}
                  />
                )}
              </div>
            )}

            {error && <p role="alert" className="rounded-md bg-error-bg px-3 py-2.5 font-bold text-error-fg">{error}</p>}

            {(contando || estado.disparo === 'esperando') && (
              <BarraDeshacer
                modo={contando ? 'cuenta' : 'esperando'}
                onTerminar={() => despachar({ tipo: 'cuenta_terminada' })}
                onDeshacer={() => despachar({ tipo: 'deshacer' })}
              />
            )}

            {mostrarBoton && (
              <div className="grid gap-2">
                <button type="button" className="rl-btn rl-btn--primary rl-btn--block" disabled={!listo || estado.iniciando} onClick={() => pedirInicio()}>
                  {estado.iniciando ? 'Empezando…' : textos?.boton}
                </button>
                {falta && !estado.iniciando && <p className="text-center text-muted">Te falta: contarnos qué pasó.</p>}
              </div>
            )}

            {ofrecePlazos(estado, config) && !contando && (
              <button
                type="button"
                className="inline-flex min-h-11 items-center justify-self-start font-bold text-text underline underline-offset-4"
                onClick={() => pedirInicio(true)}
                disabled={estado.iniciando}
              >
                Solo guardar mis plazos
              </button>
            )}

            {inicio && hayRelato(estado) && (
              <p role="status" className="text-center font-bold text-text">{FALTA_FOTO}</p>
            )}
            {/* Pie de la tarjeta: en el primer paso, la promesa; con la foto en camino, cómo sigue. */}
            {inicio
              ? <p className="rl-help text-center">{FRASE_APROBACION}</p>
              : !tipo && <p className="rl-help text-center">{AYUDA_ORDEN}</p>}
            {inicio && !hayRelato(estado) && (
              <p className="text-center text-sm text-muted">
                ¿Sin documento a mano? Prueba un ejemplo:{' '}
                {EJEMPLOS_RAPIDOS.map(([id, nombre], i) => (
                  <span key={id}>
                    {i > 0 && ' · '}
                    {/* Enlace normal: recarga la entrada aunque ya estés en /app, y así lee ?ejemplo=. */}
                    <a href={`/app?ejemplo=${id}`} className="inline-flex min-h-11 items-center font-bold text-text underline underline-offset-4">{nombre}</a>
                  </span>
                ))}
              </p>
            )}
          </section>
          {inicio && <FilaEquipo className="mt-4 justify-center" />}
        </div>

        {/* En celular la barra fija tapa el final de la página: se deja su alto libre. */}
        {(contando || estado.disparo === 'esperando') && <div aria-hidden className="h-24 lg:hidden" />}
      </div>

      {/* La landing (S2 a S9) solo acompaña al primer paso: con una foto en camino queda la app. */}
      {inicio && children}
    </>
  );
}

function QuePuedesTraer({ config, enLinea, className }: { config: ConfigEntrada; enLinea: boolean; className?: string }) {
  const tipos = opcionesTipo(config);
  // En el héroe: una línea de texto, sin fichas (direccion.md §11.4).
  if (enLinea) {
    return (
      <p className={[css.lineaTraer, className].filter(Boolean).join(' ')}>
        <b>Qué puedes traer:</b> {queTraer(config)}
      </p>
    );
  }
  return (
    <div className={['grid gap-2', className].filter(Boolean).join(' ')}>
      <p className="text-[13px] font-bold tracking-[0.06em] text-muted uppercase">Qué puedes traer</p>
      <ul className="grid gap-2 lg:grid-cols-2">
        {tipos.map(t => {
          const { traer, para, Icono } = TIPOS[t];
          return (
            <li key={t} className="grid grid-cols-[40px_minmax(0,1fr)] items-center gap-3 rounded-md border border-line bg-surface px-3 py-2.5">
              <span aria-hidden className="grid size-10 place-items-center rounded-full bg-primary-soft text-primary">
                <Icono className="size-5" />
              </span>
              <span>
                <b className="block leading-tight">{traer}</b>
                <span className="text-sm text-muted">{para}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
