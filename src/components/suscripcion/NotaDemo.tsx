import type { ReactNode } from 'react';
import { FlaskConical } from 'lucide-react';

/** Nota de demostración con el matraz: lo que es de prueba se dice siempre. */
export function NotaDemo({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-[15px] text-muted">
      <FlaskConical aria-hidden className="mt-[3px] size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
