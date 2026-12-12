'use client';

import { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';
import { enfocar, enfocarTitulo } from '@/components/foco';
import { quitarTodos } from './casosGuardados';

/**
 * «Quitar casos de este dispositivo», con confirmación en la misma pantalla (sin diálogos del navegador).
 * El foco sigue a la persona (N5): al abrir va a la pregunta, al cancelar vuelve al botón y, al quitar, al
 * título de la página (la lista y este bloque desaparecen).
 */
export function QuitarDeEsteDispositivo() {
  const [confirmando, setConfirmando] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const yaAbrio = useRef(false);

  useEffect(() => {
    if (confirmando) {
      yaAbrio.current = true;
      enfocar(raiz.current);
    } else if (yaAbrio.current) {
      raiz.current?.querySelector('button')?.focus();
    }
  }, [confirmando]);

  if (!confirmando) {
    return (
      <div ref={raiz} className="grid justify-items-start gap-1">
        <Boton variante="fantasma" onClick={() => setConfirmando(true)}>
          <Trash2 aria-hidden className="size-[18px]" />
          Quitar casos de este dispositivo
        </Boton>
        <p className="rl-help">Solo se borra la lista de este navegador. Tus casos siguen existiendo y sus enlaces funcionan.</p>
      </div>
    );
  }

  return (
    <div ref={raiz} tabIndex={-1} role="group" aria-labelledby="quitar-confirmar" className="grid gap-3 rounded-md border border-line bg-surface p-4">
      <p id="quitar-confirmar" className="font-bold">
        ¿Quitar todos los casos de este dispositivo? No se borran del servidor: si guardaste los enlaces, siguen funcionando.
      </p>
      <div className="flex flex-wrap gap-2">
        <Boton variante="peligro" pequeno onClick={() => { quitarTodos(); enfocarTitulo(); }}>
          Sí, quitarlos de aquí
        </Boton>
        <Boton variante="secundario" pequeno onClick={() => setConfirmando(false)}>
          Cancelar
        </Boton>
      </div>
    </div>
  );
}
