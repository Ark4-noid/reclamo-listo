import Link from 'next/link';
import { EncabezadoSeccion } from './EncabezadoSeccion';
import { Seccion } from './Seccion';
import { CONFIANZA, NOTA_LIMITES, NUNCA } from './textosLanding';
import css from './landing.module.css';

/** Confianza: lo que nunca hacemos, con el texto de alcance intacto, en tres columnas. */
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
      >
        Esto es lo que nunca hacemos:
      </EncabezadoSeccion>
      <div className={css.confianza}>
        {CONFIANZA.map(({ titulo, nunca, privacidad }) => (
          <div key={titulo} className={css.columna}>
            <h3>{titulo}</h3>
            <ul>
              {nunca.map(i => (
                <li key={i}>{NUNCA[i]}</li>
              ))}
            </ul>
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
