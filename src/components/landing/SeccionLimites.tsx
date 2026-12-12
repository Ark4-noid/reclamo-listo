import Link from 'next/link';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import { CONFIANZA, NOTA_LIMITES } from './textosLanding';
import css from './landing.module.css';

/** Confianza: los límites de siempre, una frase por columna. */
export function SeccionLimites() {
  return (
    <Seccion id="confianza" etiqueta="titulo-confianza">
      <EncabezadoSeccion
        id="titulo-confianza"
        rotulo="Confianza"
        titulo={
          <>
            Tú tienes la <em>última palabra</em>.
          </>
        }
      />
      <div className={css.confianza}>
        {CONFIANZA.map(({ titulo, texto, privacidad }) => (
          <div key={titulo} className={css.columna} data-revela>
            <h3>{titulo}</h3>
            <p>{texto}</p>
            {privacidad && (
              <Link href="/privacidad" className={css.enlace}>
                Cómo cuidamos tus datos
              </Link>
            )}
          </div>
        ))}
      </div>
      <p className={css.pie}>{NOTA_LIMITES}</p>
    </Seccion>
  );
}
