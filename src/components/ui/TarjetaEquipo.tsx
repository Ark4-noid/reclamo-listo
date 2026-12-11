import { Check, type LucideIcon } from 'lucide-react';

// Tarjeta de un integrante del equipo (.rl-agent): ícono con anillo, nombre, oficio y sus pasos.

export type EstadoIntegrante = 'espera' | 'trabajando' | 'listo';

type Props = {
  nombre: string;
  oficio: string;
  icono: LucideIcon;
  estado: EstadoIntegrante;
  pasos?: readonly string[];
  className?: string;
};

const PALABRA: Record<EstadoIntegrante, string> = { espera: 'En espera', trabajando: 'Trabajando', listo: 'Listo' };

export function TarjetaEquipo({ nombre, oficio, icono: Icono, estado, pasos = [], className }: Props) {
  const clase = estado === 'trabajando' ? 'is-working' : estado === 'listo' ? 'is-done' : '';
  return (
    <article className={['rl-card rl-agent', clase, className].filter(Boolean).join(' ')} data-estado={estado}>
      <div className="rl-agent-h">
        <span className="rl-av">
          <Icono aria-hidden strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <h3 className="rl-agent-n">{nombre}</h3>
          <p className="rl-agent-o">{oficio}</p>
        </div>
        <span className="text-[14px] font-bold text-muted">{PALABRA[estado]}</span>
      </div>
      {pasos.length > 0 && (
        <ul className="rl-steps">
          {pasos.map((p) => (
            <li key={p}>
              <Check aria-hidden strokeWidth={2} />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
