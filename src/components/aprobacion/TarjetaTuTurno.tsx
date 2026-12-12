'use client';

import { useEffect, type ReactNode } from 'react';
import type { Pais, Persona } from '@/contracts';
import { Boton } from '../ui/Boton';
import { Campo } from '../ui/Campo';
import { ChipEstado } from '../ui/ChipEstado';
import { Tarjeta } from '../ui/Tarjeta';
import { NOMBRE_MAX, faltantesPersona, type BorradorPersona } from './reglasAprobacion';

type Props = {
  /** null: el caso ya trae persona y no se pide (casos anteriores a la v2). */
  borrador: BorradorPersona | null;
  personaDelCaso: Persona | null;
  pais: Pais;
  /** A quién le responde la carta: «La tienda te responde aquí». */
  quienResponde: string;
  /** Mensaje del servidor si rechazó la aprobación por falta de persona (422 FALTA_PERSONA). */
  errorPersona: string | null;
  onCambiar: (borrador: BorradorPersona) => void;
  /** Enter en «Tu correo» con todo completo. */
  onListo: () => void;
  /** Hay nombre o correo recordados en este navegador: «Olvidar mis datos». */
  onOlvidar?: () => void;
  /** Confirmación tras olvidar los datos. */
  aviso: string | null;
  /** El botón principal, cuando va dentro de la tarjeta (escritorio). */
  children?: ReactNode;
};

/** «Te toca a ti»: nombre y correo se piden aquí, con la carta a la vista. */
export function TarjetaTuTurno({
  borrador, personaDelCaso, pais, quienResponde, errorPersona, onCambiar, onListo, onOlvidar, aviso, children,
}: Props) {
  const documentos = pais === 'CL' ? 'RUT' : 'CURP';

  // 422 FALTA_PERSONA: se marcan los campos que el servidor no aceptó y el foco va al primero.
  const faltan = borrador ? faltantesPersona(borrador) : [];
  const localCompleto = faltan.length === 0;
  const nombreMal = errorPersona !== null && (localCompleto || faltan.includes('nombre'));
  const correoMal = errorPersona !== null && (localCompleto || faltan.some(f => f !== 'nombre'));
  useEffect(() => {
    if (errorPersona === null) return;
    document.getElementById(nombreMal || !correoMal ? 'campo-nombre' : 'campo-correo')?.focus();
    // Solo cuando llega un error nuevo del servidor, no a cada tecla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [errorPersona]);

  return (
    // La luz Maíz del momento de aprobar va detrás de «Te toca a ti» (dirección §4.6 y §11). La tarjeta sigue sólida.
    <div className="rl-stage">
      <div aria-hidden className="rl-glow" />
      <Tarjeta como="section" turno aria-labelledby="titulo-tu-turno" className="flex flex-col gap-3">
        <h2 id="titulo-tu-turno" className="sr-only">Te toca a ti</h2>
        <ChipEstado estado="te-toca" className="self-start" />

        {borrador ? (
          <>
            <Campo
              id="campo-nombre"
              etiqueta="Tu nombre"
              name="name"
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="next"
              placeholder="Como va en la carta"
              maxLength={NOMBRE_MAX}
              value={borrador.nombre}
              error={nombreMal ? 'Revisa tu nombre.' : undefined}
              onChange={e => onCambiar({ ...borrador, nombre: e.target.value })}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  document.getElementById('campo-correo')?.focus();
                }
              }}
            />
            <Campo
              id="campo-correo"
              etiqueta="Tu correo"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="send"
              placeholder={quienResponde}
              maxLength={254}
              value={borrador.correo}
              ayuda={`Lo guardamos en este navegador para la próxima vez. No pedimos ${documentos} ni otros datos.`}
              error={correoMal ? 'Revisa tu correo.' : undefined}
              onChange={e => onCambiar({ ...borrador, correo: e.target.value })}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onListo();
                }
              }}
            />
            {errorPersona && <p role="alert" className="aviso-rojo">{errorPersona}</p>}
            {onOlvidar && (
              <Boton variante="fantasma" pequeno className="self-start" onClick={onOlvidar}>
                Olvidar mis datos en este navegador
              </Boton>
            )}
            <p role="status" className="rl-help empty:hidden">{aviso}</p>
          </>
        ) : personaDelCaso ? (
          <p className="break-words">
            Va firmada por <span className="font-bold">{personaDelCaso.nombre}</span>.{' '}
            <span className="text-muted">Te responden a {personaDelCaso.correo}.</span>
          </p>
        ) : null}

        {children}
      </Tarjeta>
    </div>
  );
}
