'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Mail } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';
import { TEXTO_DESDE_INDICE } from './inicioIndice';
import { Campo } from '@/components/ui/Campo';
import { MENSAJE_ENVIADO, errorDeCorreo } from './correoEnlaces';


/**
 * «Envíame mis enlaces» (04 §2). La respuesta del servidor es siempre la misma y la pantalla también:
 * pase lo que pase (incluso sin conexión), muestra el mismo mensaje. Así no se revela qué correos tienen casos.
 * Antes de enviar revisa solo el formato del correo (N4): si no tiene forma de correo, lo dice en el campo y no envía.
 */
export function FormularioMisEnlaces() {
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const campo = useRef<HTMLDivElement>(null);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    const problema = errorDeCorreo(correo);
    if (problema) {
      setError(problema);
      setEnviado(false);
      // El foco vuelve al campo: el lector lee el error, ligado por aria-describedby.
      campo.current?.querySelector('input')?.focus();
      return;
    }
    setError(undefined);
    setEnviando(true);
    try {
      await fetch('/api/mis-enlaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo: correo.trim().slice(0, 254) }),
      });
    } catch {
      // Mismo mensaje: la pantalla no distingue resultados.
    } finally {
      setEnviando(false);
      setEnviado(true);
    }
  }

  return (
    <section aria-labelledby="mis-enlaces" className="grid gap-3">
      <h2 id="mis-enlaces" className="text-[22px] leading-tight">
        Envíame mis enlaces
      </h2>
      <p className="rl-help">
        ¿Hiciste un caso en otro teléfono o se borró la lista? Te mandamos los enlaces de tus casos.
        {' '}{TEXTO_DESDE_INDICE}
      </p>
      <form onSubmit={enviar} className="grid gap-3" noValidate>
        <div ref={campo}>
          <Campo
            etiqueta="Tu correo"
            type="email"
            name="correo"
            autoComplete="email"
            inputMode="email"
            placeholder="nombre@correo.example"
            required
            maxLength={254}
            value={correo}
            error={error}
            onChange={e => { setCorreo(e.target.value); setEnviado(false); setError(undefined); }}
          />
        </div>
        <Boton type="submit" bloque disabled={enviando || correo.trim() === ''}>
          <Mail aria-hidden className="size-[18px]" />
          Envíame mis enlaces
        </Boton>
      </form>
      <p role="status" className="min-h-6 font-bold">
        {enviado ? MENSAJE_ENVIADO : ''}
      </p>
      <p className="rl-help">Es una demostración: el correo solo llega a direcciones del buzón de prueba.</p>
    </section>
  );
}
