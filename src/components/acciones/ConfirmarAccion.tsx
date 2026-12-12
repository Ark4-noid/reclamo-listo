import Link from 'next/link';
import type { OpcionAccion } from '@/contracts';
import { Kicker } from '@/components/caso/Kicker';
import { TituloPantalla } from '@/components/caso/TituloPantalla';
import { PAR, type VistaDominio } from '@/services/acciones/dominio';
import { FormularioConfirmar, type OpcionFormulario } from './FormularioConfirmar';
import { ETIQUETA, EN_CURSO, NO_PUDIMOS, SIN_JAVASCRIPT, abrir, pregunta, queVaAPasar, sinCambios, titulo } from './textosAccion';

type Props = {
  token: string;
  vista: VistaDominio;
  marcada: OpcionAccion;
  fija: boolean;
  destino: string;
  error: boolean;
};

/** La pantalla del boceto (17 y 19): la opción del correo viene marcada; se puede cambiar antes de confirmar. */
export function ConfirmarAccion({ token, vista, marcada, fija, destino, error }: Props) {
  const opcion = (o: OpcionAccion): OpcionFormulario => ({ opcion: o, etiqueta: ETIQUETA[o], detalle: queVaAPasar(o, vista) });
  const [a, b] = PAR[vista.t];
  return (
    <section aria-labelledby="titulo-accion" className="rl-card rl-card--turn grid w-full max-w-[480px] gap-4 p-5 lg:p-6">
      <Kicker como="p">{titulo(vista)}</Kicker>
      <div id="titulo-accion">
        <TituloPantalla destacada={vista.t === 'caso' ? 'respondieron' : 'suscripción'}>{pregunta(vista)}</TituloPantalla>
      </div>
      {fija && (
        <p className="text-[15px] text-muted">
          Ya elegiste esta opción y falta un paso. Toca «Terminar» para completarlo.
        </p>
      )}
      <FormularioConfirmar
        token={token}
        opciones={[opcion(a), opcion(b)]}
        marcada={marcada}
        fija={fija}
        leyenda={pregunta(vista)}
        textos={{ enCurso: EN_CURSO, noPudimos: NO_PUDIMOS, sinJavaScript: SIN_JAVASCRIPT }}
        errorInicial={error}
      />
      <p className="text-[15px] text-muted">{sinCambios(vista.t)}</p>
      <Link href={destino} prefetch={false} className="rl-enlace justify-self-start">
        {abrir(vista.t)}
      </Link>
    </section>
  );
}
