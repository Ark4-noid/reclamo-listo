'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Boton } from '@/components/ui/Boton';
import { quitarTodos } from './casosGuardados';

/** «Quitar casos de este dispositivo», con confirmación en la misma pantalla (sin diálogos del navegador). */
export function QuitarDeEsteDispositivo() {
  const [confirmando, setConfirmando] = useState(false);

  if (!confirmando) {
    return (
      <div className="grid justify-items-start gap-1">
        <Boton variante="fantasma" onClick={() => setConfirmando(true)}>
          <Trash2 aria-hidden className="size-[18px]" />
          Quitar casos de este dispositivo
        </Boton>
        <p className="rl-help">Solo se borra la lista de este navegador. Tus casos siguen existiendo y sus enlaces funcionan.</p>
      </div>
    );
  }

  return (
    <div role="group" aria-labelledby="quitar-confirmar" className="grid gap-3 rounded-md border border-line bg-surface p-4">
      <p id="quitar-confirmar" className="font-bold">
        ¿Quitar todos los casos de este dispositivo? No se borran del servidor: si guardaste los enlaces, siguen funcionando.
      </p>
      <div className="flex flex-wrap gap-2">
        <Boton variante="peligro" pequeno onClick={() => { quitarTodos(); setConfirmando(false); }}>
          Sí, quitarlos de aquí
        </Boton>
        <Boton variante="secundario" pequeno onClick={() => setConfirmando(false)}>
          Cancelar
        </Boton>
      </div>
    </div>
  );
}
