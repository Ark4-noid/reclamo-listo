'use client';

import { useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';

type Base = {
  etiqueta: string;
  ayuda?: string;
  /** Mensaje de error: marca el campo como inválido y se anuncia junto con él. */
  error?: string;
};

type Props =
  | (Base & { multilinea?: false } & InputHTMLAttributes<HTMLInputElement>)
  | (Base & { multilinea: true } & TextareaHTMLAttributes<HTMLTextAreaElement>);

/** Campo de marca (.rl-field): etiqueta visible, ayuda y error ligados por aria-describedby. */
export function Campo(props: Props) {
  const propio = useId();
  const { etiqueta, ayuda, error, id = propio } = props;
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;
  const describe = [idAyuda, idError].filter(Boolean).join(' ') || undefined;
  const comunes = { id, 'aria-describedby': describe, 'aria-invalid': error ? true : undefined } as const;

  let control;
  if (props.multilinea) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { etiqueta: _e, ayuda: _a, error: _r, multilinea: _m, id: _i, className, ...resto } = props;
    control = <textarea {...resto} {...comunes} className={['rl-textarea', className].filter(Boolean).join(' ')} />;
  } else {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { etiqueta: _e, ayuda: _a, error: _r, multilinea: _m, id: _i, className, ...resto } = props;
    control = <input {...resto} {...comunes} className={['rl-input', className].filter(Boolean).join(' ')} />;
  }

  return (
    <div className="rl-field">
      <label htmlFor={id} className="rl-label">
        {etiqueta}
      </label>
      {ayuda && (
        <p id={idAyuda} className="rl-help">
          {ayuda}
        </p>
      )}
      {control}
      {error && (
        <p id={idError} className="text-[15px] font-bold text-error-fg">
          {error}
        </p>
      )}
    </div>
  );
}
