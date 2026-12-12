import type { AgenteId } from '@/contracts';

// Marca 2.0: el equipo como personajes. Cada agente es un animal con su color (libro de marca 2.0,
// docs/marca/libro-de-marca-2.html). Dibujos propios en una retícula de 120; los ojos van en
// <g class="eye"> para que parpadeen y todo el dibujo en <g class="pj-cuerpo"> para que respire y salude
// (globals.css, .rl-pj). La fase de cada uno sale de `data-personaje`, en CSS: es fija, sin azar en el render.
// Son decorativos: el nombre del agente siempre va en texto al lado, así que el SVG lleva aria-hidden.

/** Dibujo de cada integrante (contenido fijo, escrito aquí: no viene de la persona ni de la red). */
const CUERPO: Readonly<Record<AgenteId, string>> = {
  // búho con brújula
  coordinador:
    '<path d="M30 48L34 22L52 40Z" fill="#F4B8CC"/><path d="M90 48L86 22L68 40Z" fill="#F4B8CC"/><ellipse cx="60" cy="72" rx="35" ry="32" fill="#F4B8CC"/><ellipse cx="60" cy="88" rx="20" ry="14" fill="#FBE0EA"/><circle cx="46" cy="62" r="12" fill="#FFFCF6"/><circle cx="74" cy="62" r="12" fill="#FFFCF6"/><g class="eye"><circle cx="46" cy="62" r="5.5" fill="#1B1A17"/><circle cx="48" cy="60" r="1.8" fill="#fff"/></g><g class="eye"><circle cx="74" cy="62" r="5.5" fill="#1B1A17"/><circle cx="76" cy="60" r="1.8" fill="#fff"/></g><path d="M55.5 73h9l-4.5 7.5z" fill="#E9A93A"/><ellipse cx="34" cy="78" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><ellipse cx="86" cy="78" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><circle cx="97" cy="34" r="13" fill="#E0608A" stroke="#FFFCF6" stroke-width="3"/><path d="M97 24.5l3.6 9.5-3.6 9.5-3.6-9.5z" fill="#FFFCF6"/><circle cx="97" cy="34" r="2" fill="#E0608A"/>',
  // conejo con ondas de sonido
  escucha:
    '<g transform="rotate(-10 45 30)"><ellipse cx="45" cy="30" rx="10" ry="26" fill="#FFBFA8"/><ellipse cx="45" cy="32" rx="4.5" ry="17" fill="#FF7A59" opacity=".7"/></g><g transform="rotate(20 77 32)"><ellipse cx="77" cy="32" rx="10" ry="26" fill="#FFBFA8"/><ellipse cx="77" cy="34" rx="4.5" ry="17" fill="#FF7A59" opacity=".7"/></g><ellipse cx="60" cy="74" rx="34" ry="30" fill="#FFBFA8"/><path d="M99 30q6 6 0 12M105 25q11 11 0 22" fill="none" stroke="#FF7A59" stroke-width="3" stroke-linecap="round"/><g class="eye"><circle cx="48" cy="70" r="5" fill="#1B1A17"/><circle cx="49.7" cy="68.3" r="1.7" fill="#fff"/></g><g class="eye"><circle cx="72" cy="70" r="5" fill="#1B1A17"/><circle cx="73.7" cy="68.3" r="1.7" fill="#fff"/></g><ellipse cx="38" cy="80" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><ellipse cx="82" cy="80" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><path d="M54 82 Q60 88 66 82" fill="none" stroke="#1B1A17" stroke-width="3" stroke-linecap="round"/>',
  // mapache con lentes
  lector:
    '<circle cx="32" cy="42" r="13" fill="#A9A6B8"/><circle cx="32" cy="42" r="6" fill="#6E6A80"/><circle cx="88" cy="42" r="13" fill="#A9A6B8"/><circle cx="88" cy="42" r="6" fill="#6E6A80"/><ellipse cx="60" cy="70" rx="35" ry="31" fill="#BDBACB"/><ellipse cx="60" cy="86" rx="18" ry="13" fill="#ECEAF2"/><path d="M24 66Q34 52 60 58Q86 52 96 66Q86 78 60 72Q34 78 24 66Z" fill="#4A4757"/><g class="eye"><circle cx="47" cy="65" r="7" fill="#fff"/><circle cx="48" cy="65" r="4" fill="#1B1A17"/></g><g class="eye"><circle cx="73" cy="65" r="7" fill="#fff"/><circle cx="74" cy="65" r="4" fill="#1B1A17"/></g><circle cx="47" cy="65" r="11.5" fill="none" stroke="#E9A93A" stroke-width="3"/><circle cx="73" cy="65" r="11.5" fill="none" stroke="#E9A93A" stroke-width="3"/><path d="M58.5 64h3" stroke="#E9A93A" stroke-width="3" stroke-linecap="round"/><ellipse cx="60" cy="80" rx="4.5" ry="3.2" fill="#1B1A17"/><path d="M55 86Q60 90 65 86" fill="none" stroke="#1B1A17" stroke-width="2.6" stroke-linecap="round"/>',
  // tortuga con el signo de párrafo
  derechos:
    '<circle cx="60" cy="50" r="29" fill="#A6E0BE"/><g class="eye"><circle cx="48" cy="48" r="5" fill="#1B1A17"/><circle cx="49.7" cy="46.3" r="1.7" fill="#fff"/></g><g class="eye"><circle cx="72" cy="48" r="5" fill="#1B1A17"/><circle cx="73.7" cy="46.3" r="1.7" fill="#fff"/></g><ellipse cx="38" cy="58" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><ellipse cx="82" cy="58" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><path d="M54 60 Q60 66 66 60" fill="none" stroke="#1B1A17" stroke-width="3" stroke-linecap="round"/><path d="M16 114Q16 78 60 78Q104 78 104 114Z" fill="#3FA676"/><path d="M36 82l8 14-8 16M84 82l-8 14 8 16M44 96h32" fill="none" stroke="#7FCB9F" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="100" r="12" fill="#FFFCF6"/><text x="60" y="106.5" text-anchor="middle" font-family="Georgia,serif" font-size="18" font-weight="700" fill="#1B1A17">§</text>',
  // perro con gorro y lupa
  detective:
    '<ellipse cx="60" cy="70" rx="33" ry="31" fill="#F0C27E"/><ellipse cx="27" cy="70" rx="10" ry="21" fill="#B97F3E" transform="rotate(18 27 70)"/><ellipse cx="93" cy="70" rx="10" ry="21" fill="#B97F3E" transform="rotate(-18 93 70)"/><path d="M30 50Q60 14 90 50Z" fill="#7A5A3A"/><path d="M58 22l-6-8M62 22l6-8" stroke="#7A5A3A" stroke-width="4" stroke-linecap="round"/><ellipse cx="60" cy="50" rx="36" ry="6.5" fill="#5E4329"/><g class="eye"><circle cx="48" cy="64" r="5" fill="#1B1A17"/><circle cx="49.7" cy="62.3" r="1.7" fill="#fff"/></g><g class="eye"><circle cx="72" cy="64" r="5" fill="#1B1A17"/><circle cx="73.7" cy="62.3" r="1.7" fill="#fff"/></g><ellipse cx="38" cy="74" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><ellipse cx="82" cy="74" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><ellipse cx="60" cy="82" rx="15" ry="11" fill="#FBE3BC"/><ellipse cx="60" cy="77" rx="5.5" ry="3.8" fill="#1B1A17"/><path d="M55 85Q60 89 65 85" fill="none" stroke="#1B1A17" stroke-width="2.6" stroke-linecap="round"/><circle cx="101" cy="96" r="11" fill="rgba(255,255,255,.65)" stroke="#1B1A17" stroke-width="4"/><path d="M93 104l-8 9" stroke="#1B1A17" stroke-width="5" stroke-linecap="round"/>',
  // pulpo con lápiz
  redactor:
    '<path d="M34 76q-7 14 2 26M50 80q-4 16 3 28M70 80q4 16-3 28M86 76q7 14-2 26" fill="none" stroke="#8B6CEB" stroke-width="11" stroke-linecap="round"/><ellipse cx="60" cy="54" rx="35" ry="33" fill="#C7B5F8"/><circle cx="44" cy="34" r="5" fill="#fff" opacity=".5"/><g class="eye"><circle cx="48" cy="56" r="5" fill="#1B1A17"/><circle cx="49.7" cy="54.3" r="1.7" fill="#fff"/></g><g class="eye"><circle cx="72" cy="56" r="5" fill="#1B1A17"/><circle cx="73.7" cy="54.3" r="1.7" fill="#fff"/></g><ellipse cx="38" cy="66" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><ellipse cx="82" cy="66" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><path d="M54 68 Q60 74 66 68" fill="none" stroke="#1B1A17" stroke-width="3" stroke-linecap="round"/><g transform="rotate(28 96 88)"><rect x="92" y="68" width="8" height="30" rx="2" fill="#1B1A17"/><path d="M92 98h8l-4 8z" fill="#E9A93A"/></g>',
  // gato con visto
  revisor:
    '<path d="M30 54L34 20L56 42Z" fill="#A9C4FA"/><path d="M90 54L86 20L64 42Z" fill="#A9C4FA"/><path d="M35 45L37 29L48 40Z" fill="#FF9DB5"/><path d="M85 45L83 29L72 40Z" fill="#FF9DB5"/><ellipse cx="60" cy="70" rx="35" ry="31" fill="#A9C4FA"/><g class="eye"><circle cx="48" cy="66" r="5" fill="#1B1A17"/><circle cx="49.7" cy="64.3" r="1.7" fill="#fff"/></g><g class="eye"><circle cx="72" cy="66" r="5" fill="#1B1A17"/><circle cx="73.7" cy="64.3" r="1.7" fill="#fff"/></g><ellipse cx="38" cy="76" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><ellipse cx="82" cy="76" rx="6" ry="3.5" fill="#FF8FA3" opacity=".45"/><path d="M54 78 Q60 84 66 78" fill="none" stroke="#1B1A17" stroke-width="3" stroke-linecap="round"/><path d="M22 76h14M24 84l12-3M98 76H84M96 84l-12-3" stroke="#1B1A17" stroke-width="2" stroke-linecap="round" opacity=".4"/><circle cx="96" cy="32" r="13" fill="#4C7DF0" stroke="#FFFCF6" stroke-width="3"/><path d="M90 32l4 4 8-8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
};

/** Color y tinte de cada personaje, como variables de tokens.css (--ui-ag-*). */
export function colorPersonaje(agente: AgenteId): { color: string; tinte: string } {
  return { color: `var(--ui-ag-${agente})`, tinte: `var(--ui-ag-${agente}-bg)` };
}

type Props = {
  agente: AgenteId;
  /** Lado en píxeles. Desde 24 se distingue la cara. */
  tam?: number;
  /** Flota apenas, como si estuviera trabajando (sin movimiento si el sistema lo pide). */
  flota?: boolean;
  className?: string;
};

export function Personaje({ agente, tam = 40, flota = false, className }: Props) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={tam}
      height={tam}
      aria-hidden
      focusable="false"
      data-personaje={agente}
      className={['rl-pj', flota && 'rl-pj--flota', className].filter(Boolean).join(' ')}
      dangerouslySetInnerHTML={{ __html: `<g class="pj-cuerpo">${CUERPO[agente]}</g>` }}
    />
  );
}
