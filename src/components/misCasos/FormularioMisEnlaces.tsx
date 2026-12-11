'use client';

import { useState, type FormEvent } from 'react';
import { Mail } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';
import { hoyLocal, textoDesdeIndice } from './inicioIndice';
import { Campo } from '@/components/ui/Campo';

export const MENSAJE_ENVIADO = 'Si hay casos con ese correo, te llegan en unos minutos.';

/**
 * «Envíame mis enlaces» (04 §2). La respuesta del servidor es siempre la misma y la pantalla también:
 * pase lo que pase (incluso sin conexión), muestra el mismo mensaje. Así no se revela qué correos tienen casos.
 */
export function FormularioMisEnlaces() {
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    try {
      await fetch('/api/mis-enlaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo: correo.slice(0, 254) }),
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
      <h2 id="mis-enlaces" className="font-display text-[19px] leading-tight font-bold">
        Envíame mis enlaces
      </h2>
      <p className="rl-help" suppressHydrationWarning>
        ¿Hiciste un caso en otro teléfono o se borró la lista? Te mandamos los enlaces de tus casos.
        {' '}{textoDesdeIndice(hoyLocal())}
      </p>
      <form onSubmit={enviar} className="grid gap-3" noValidate>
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
          onChange={e => { setCorreo(e.target.value); setEnviado(false); }}
        />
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
