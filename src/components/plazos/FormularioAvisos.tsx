'use client';

import { useState, type FormEvent } from 'react';
import { Bell } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';
import { Campo } from '@/components/ui/Campo';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { fechaLarga, hoyEn } from '@/lib/fechas';
import type { Pais } from '@/contracts';
import { guardarCorreoAvisos, type VistaPlazos } from './clientePlazos';
import { AVISOS_APAGADOS, AYUDA_AVISOS, NOTA_BUZON_PRUEBA } from './textosPlazos';

type Props = {
  casoId: string;
  pais: Pais;
  conCorreo: boolean;
  avisosActivos: boolean;
  onGuardado?: (vista: VistaPlazos) => void;
};

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** «¿Te avisamos antes de que venzan?»: un campo, opcional. Los avisos van al buzón de prueba. */
export function FormularioAvisos({ casoId, pais, conCorreo, avisosActivos, onGuardado }: Props) {
  const [correo, setCorreo] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<string | null>(conCorreo ? 'Ya guardamos un correo para avisarte. Puedes cambiarlo.' : null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!CORREO.test(correo.trim())) {
      setError('Escribe un correo válido, por ejemplo nombre@correo.com.');
      return;
    }
    setError(undefined);
    setEnviando(true);
    try {
      const vista = await guardarCorreoAvisos(casoId, correo.trim());
      const primero = vista.avisos.map(a => a.programadoPara).sort()[0];
      setListo(primero
        ? `Listo. Te escribimos el ${fechaLarga(hoyEn(pais, new Date(primero)))} al buzón de prueba.`
        : 'Listo. Guardamos tu correo.');
      onGuardado?.(vista);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar tu correo. Inténtalo de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Tarjeta como="section" aria-labelledby="avisos-titulo" className="flex flex-col gap-3">
      <h2 id="avisos-titulo" className="sr-only">Avisos por correo</h2>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
        <Campo
          etiqueta="¿Te avisamos antes de que venzan?"
          type="email"
          name="correo"
          autoComplete="email"
          inputMode="email"
          placeholder="Tu correo"
          value={correo}
          onChange={e => setCorreo(e.target.value)}
          error={error}
        />
        <Boton type="submit" bloque disabled={enviando}>
          <Bell aria-hidden className="size-5" />
          {enviando ? 'Guardando…' : 'Avísame'}
        </Boton>
      </form>
      <p role="status" className="font-semibold">{listo}</p>
      <p className="rl-help">{AYUDA_AVISOS}</p>
      <p className="rl-help">{avisosActivos ? NOTA_BUZON_PRUEBA : AVISOS_APAGADOS}</p>
    </Tarjeta>
  );
}
