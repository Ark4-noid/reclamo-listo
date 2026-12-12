import { ETAPAS, type Tablero, type Tarjeta } from '../reductorEventos';
import { AGENTES } from '../textos';

const ORDEN = ETAPAS.flatMap(e => e.agentes);

/** Último seq que tocó la tarjeta: sirve para elegir, en una pareja «a la vez», a quien se movió más reciente. */
function ultimoSeq(t: Tarjeta): number {
  return t.pasos.at(-1)?.seq ?? -1;
}

/** El agente que la pantalla sigue: el que trabaja con el paso más reciente. */
function agenteActivo(tablero: Tablero): Tarjeta | null {
  const trabajando = ORDEN.map(a => tablero.tarjetas[a]).filter(t => t.estado === 'trabajando');
  if (trabajando.length === 0) return null;
  return trabajando.reduce((a, b) => (ultimoSeq(b) > ultimoSeq(a) ? b : a));
}

/** Frase de la línea «Ahora»: el último paso del agente activo o, si aún no hay pasos, su actividad. */
export function fraseAhora(tablero: Tablero): string | null {
  const t = agenteActivo(tablero);
  if (!t) return null;
  const texto = t.pasos.at(-1)?.texto ?? t.actividad;
  return texto ? `${AGENTES[t.agente].nombre}: ${texto}` : null;
}

const SEGMENTO: Readonly<Record<Tarjeta['estado'], string>> = {
  espera: 'bg-line',
  trabajando: 'rl-seg--live',
  listo: 'bg-primary',
  problema: 'bg-error-fg',
};

type Props = { tablero: Tablero };

/**
 * Marcador del equipo (dirección v2 §4.4, puntos 1 y 2, sin efectos según §11): «N de 6 listos», una barra
 * de 6 segmentos y la línea «Ahora». Solo visual: lo que pasa ya lo anuncia el tablero con su aria-live, así que la barra y la
 * línea «Ahora» van con aria-hidden. El texto de «Ahora» se pinta desde un atributo con CSS para no
 * duplicar en el DOM la frase que ya muestra la tarjeta.
 */
export function MarcadorEquipo({ tablero }: Props) {
  const tarjetas = ORDEN.map(a => tablero.tarjetas[a]);
  const listos = tarjetas.filter(t => t.estado === 'listo').length;
  const ahora = fraseAhora(tablero);

  return (
    // En celular queda fijo arriba, en una barra de vidrio (el tablero es el único lugar con vidrio, §11):
    // así, con scroll, siempre se ve quién trabaja (dirección v2 §4.4, punto 9).
    <div className="rl-marcador sticky top-0 z-10 -mx-4 flex flex-col gap-2 border-b border-glass-line bg-glass px-4 py-3 backdrop-blur-[20px] md:-mx-6 md:px-6 lg:static lg:mx-0 lg:gap-2.5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="text-base tabular-nums text-text">
          <span className="font-bold">{listos} de {tarjetas.length}</span> listos
        </p>
        <div aria-hidden className="flex min-w-[9rem] flex-1 gap-1">
          {tarjetas.map(t => (
            <span key={t.agente} data-estado={t.estado} className={`h-1 flex-1 rounded-full ${SEGMENTO[t.estado]}`} />
          ))}
        </div>
      </div>
      {ahora && <p aria-hidden data-ahora={ahora} className="rl-ahora max-lg:truncate" />}
    </div>
  );
}
