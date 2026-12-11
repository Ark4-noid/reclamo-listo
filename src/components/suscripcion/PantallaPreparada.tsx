'use client';

import type { ContactoSuscripcionPeticion, Suscripcion } from '@/contracts';

import { useEffect, useState, type FormEvent } from 'react';
import { BellRing, Hand, Zap } from 'lucide-react';
import { guardarPersona, leerPersona } from '../borrador';
import { Boton } from '../ui/Boton';
import { Campo } from '../ui/Campo';
import { ChipEstado } from '../ui/ChipEstado';
import { Tarjeta } from '../ui/Tarjeta';
import { LineaTiempoSuscripcion } from './LineaTiempoSuscripcion';
import { DondeSeCancela } from './DondeSeCancela';
import { HojaSolicitud } from './HojaSolicitud';
import { NotaDemo } from './NotaDemo';
import { Plegable } from './Plegable';
import { ResumenSuscripcion } from './ResumenSuscripcion';
import { sinErrores, validarContacto, type ErroresContacto, type ResultadoContacto } from './contactoSuscripcion';
import { diaDelAvisoPrevisto, lineaDeTiempo } from './textosSuscripcion';

type Props = {
  suscripcion: Suscripcion;
  onContacto: (contacto: ContactoSuscripcionPeticion) => Promise<ResultadoContacto>;
};

const AYUDA_SIN_AVISO = 'Hasta que toques el botón, no hay aviso programado.';
export const ID_CAMPO_NOMBRE = 'contacto-nombre';
export const ID_CAMPO_CORREO = 'contacto-correo';

/** El primer campo que falta o está mal; si están bien, el nombre. */
function primerCampo(e: ErroresContacto): HTMLElement | null {
  return document.getElementById(e.nombre === undefined && e.correo !== undefined ? ID_CAMPO_CORREO : ID_CAMPO_NOMBRE);
}

/**
 * R7 · `preparada`: el equipo ya leyó la captura y dejó lista la solicitud, pero falta a quién avisar.
 * La tarjeta «Te toca a ti» pide nombre y correo (rellenados si el navegador los recuerda).
 * «Decidir ahora» exige el contacto: sin él, lleva al formulario.
 */
export function PantallaPreparada({ suscripcion, onContacto }: Props) {
  const { datos, canal, solicitud } = suscripcion;
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [recordados, setRecordados] = useState(false);
  const [errores, setErrores] = useState<ErroresContacto>({});
  const [enviando, setEnviando] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [pidioDecidir, setPidioDecidir] = useState(false);

  // El nombre y el correo que el navegador recuerda de un caso anterior.
  useEffect(() => {
    const persona = leerPersona();
    setNombre(persona.nombre);
    setCorreo(persona.correo);
    setRecordados(persona.nombre !== '' || persona.correo !== '');
  }, []);

  if (!datos) return null;

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (enviando) return;
    const contacto = { nombre, correo };
    const encontrados = validarContacto(contacto);
    setErrores(encontrados);
    setProblema(null);
    if (!sinErrores(encontrados)) {
      primerCampo(encontrados)?.focus();
      return;
    }
    setEnviando(true);
    guardarPersona({ nombre: nombre.trim(), correo: correo.trim() });
    const resultado = await onContacto(contacto);
    // Si salió bien, la página pasa sola a «vigilando» y este formulario desaparece.
    if (!resultado.ok) {
      setProblema(resultado.mensaje || null);
      setEnviando(false);
    }
  };

  const decidirAhora = () => {
    setPidioDecidir(true);
    const campo = primerCampo(validarContacto({ nombre, correo }));
    campo?.scrollIntoView({ block: 'center' });
    campo?.focus({ preventScroll: true });
  };

  return (
    <div className="grid animate-aparecer items-start gap-5 lg:grid-cols-[7fr_5fr] lg:gap-8">
      <div className="grid gap-4">
        <div className="grid gap-2">
          <h1 className="text-[28px] leading-[1.2] font-bold tracking-[-0.02em] text-balance lg:text-[34px] lg:leading-[1.15]">
            Listo. Te avisamos el {diaDelAvisoPrevisto(datos)}.
          </h1>
          <p className="max-w-[60ch] text-lg text-muted">
            Un día antes del cobro, con la cancelación lista. No cancelamos nada sin que tú lo decidas.
          </p>
        </div>

        <LineaTiempoSuscripcion hitos={lineaDeTiempo(suscripcion)} />

        <Tarjeta como="section" turno className="grid gap-3" aria-labelledby="titulo-te-toca">
          <h2 id="titulo-te-toca" className="sr-only">¿A quién le avisamos?</h2>
          <ChipEstado estado="te-toca" icono={Hand} className="justify-self-start" />
          <form onSubmit={e => void enviar(e)} noValidate className="grid gap-3">
            <Campo
              id={ID_CAMPO_NOMBRE}
              etiqueta="Tu nombre"
              value={nombre}
              onChange={e => setNombre(e.target.value)}
              autoComplete="name"
              maxLength={80}
              disabled={enviando}
              error={errores.nombre}
            />
            <Campo
              id={ID_CAMPO_CORREO}
              etiqueta="¿A qué correo te avisamos?"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={correo}
              onChange={e => setCorreo(e.target.value)}
              autoComplete="email"
              disabled={enviando}
              ayuda={recordados ? `Recordados de tu caso anterior. ${AYUDA_SIN_AVISO}` : AYUDA_SIN_AVISO}
              error={errores.correo}
            />
            {pidioDecidir && (
              <p role="status" className="aviso-ambar">Para decidir, primero dinos a quién avisamos.</p>
            )}
            {problema && <p role="alert" className="aviso-rojo">{problema}</p>}
            <Boton type="submit" disabled={enviando} className="lg:justify-self-start">
              <BellRing aria-hidden />
              {enviando ? 'Enviando…' : 'Avísame aquí'}
            </Boton>
          </form>
        </Tarjeta>
      </div>

      <div className="grid gap-4 lg:sticky lg:top-6">
        <ResumenSuscripcion datos={datos} />
        {canal && solicitud && (
          <Plegable titulo="Lo que dejamos preparado">
            <DondeSeCancela canal={canal} servicio={datos.servicio} sinMarco />
            <HojaSolicitud solicitud={solicitud} persona={suscripcion.persona} />
          </Plegable>
        )}
        <Boton variante="secundario" bloque onClick={decidirAhora}>
          <Zap aria-hidden />
          Decidir ahora
        </Boton>
        {canal?.demostracion && <NotaDemo>{datos.servicio} es un servicio de demostración. No existe.</NotaDemo>}
      </div>
    </div>
  );
}
