'use client';

import { useEffect, useState } from 'react';
import { Copy } from 'lucide-react';

type Props = {
  texto: string;
  etiqueta: string;
  className?: string;
};

async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Sin permiso o sin portapapeles moderno: se copia desde un cuadro de texto temporal.
    const area = document.createElement('textarea');
    area.value = texto;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

/** Copia con un toque. Al copiar dice «Copiado ✓». */
export function BotonCopiar({ texto, etiqueta, className = 'rl-btn rl-btn--secondary rl-btn--block' }: Props) {
  const [estado, setEstado] = useState<'inicial' | 'copiado' | 'fallo'>('inicial');

  useEffect(() => {
    if (estado === 'inicial') return;
    const t = setTimeout(() => setEstado('inicial'), 2500);
    return () => clearTimeout(t);
  }, [estado]);

  return (
    <button type="button" className={className} onClick={() => void copiar(texto).then(ok => setEstado(ok ? 'copiado' : 'fallo'))}>
      {estado === 'inicial' && <Copy aria-hidden className="size-5 shrink-0" />}
      <span aria-live="polite">
        {estado === 'copiado' ? 'Copiado ✓' : estado === 'fallo' ? 'No se pudo copiar. Selecciona el texto.' : etiqueta}
      </span>
    </button>
  );
}
