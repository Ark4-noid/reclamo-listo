import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { OpcionAccion } from '@/contracts';
import { AvisoAccion } from '@/components/acciones/AvisoAccion';
import { ConfirmarAccion } from '@/components/acciones/ConfirmarAccion';
import { MarcoAccion } from '@/components/acciones/MarcoAccion';
import { EN_CURSO, abrir, titulo, yaDecidido } from '@/components/acciones/textosAccion';
import { depsAcciones, secretoAcciones } from '@/services/acciones/entorno';
import { estadoPagina } from '@/services/acciones/pagina';

// GET /a/[token] — la página de confirmación de un botón de correo. SIN EFECTOS (R2): solo lee.
// La acción ocurre con POST /api/acciones cuando la persona toca «Confirmar».
// Cabeceras: X-Robots-Tag y Referrer-Policy salen de next.config.ts (`/a/:resto*`); la página es dinámica, así
// que Next responde `Cache-Control: no-store`. Las metaetiquetas repiten noindex y no-referrer por si acaso.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const metadata: Metadata = {
  title: 'Confirma tu respuesta · Reclamo Listo',
  robots: { index: false, follow: false, nocache: true },
  referrer: 'no-referrer',
};

/** E.7: la cursiva va en lo que la persona ya resolvió; «no te han respondido» no la lleva. */
const DESTACADA_DECISION: Partial<Record<OpcionAccion, string>> = { resuelto: 'resolvió', cancelar: 'cancelas', mantener: 'mantienes' };

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ r?: string | string[] }>;
};

export default async function PaginaAccion({ params, searchParams }: Props) {
  const secreto = secretoAcciones();
  if (!secreto) notFound(); // R9: sin ACTION_TOKEN_SECRET la capacidad no existe.

  const { token: crudo } = await params;
  const { r } = await searchParams;
  let token = crudo;
  try {
    token = decodeURIComponent(crudo);
  } catch {
    // un % suelto: el token no es válido y la verificación lo dirá
  }
  const e = await estadoPagina(token, secreto, depsAcciones());
  const glifo = (e.estado === 'listo' || e.estado === 'decidido' || e.estado === 'en_curso' || e.estado === 'no_disponible')
    && e.vista.t === 'suscripcion' ? 'campana' : 'visto';

  let contenido;
  switch (e.estado) {
    case 'invalido':
      contenido = <AvisoAccion titulo="Este enlace no es válido." salida={{ href: '/', texto: 'Ir al inicio' }} />;
      break;
    case 'vencido':
      contenido = (
        <AvisoAccion titulo="Este enlace venció." salida={{ href: e.destino, texto: abrir(e.t) }}>
          <p className="text-[15px] text-muted">El enlace de tu caso sigue sirviendo: ahí puedes responder.</p>
        </AvisoAccion>
      );
      break;
    case 'inexistente':
      contenido = (
        <AvisoAccion titulo="Este caso ya venció." salida={{ href: '/', texto: 'Empezar uno nuevo' }}>
          <p className="text-[15px] text-muted">Borramos los casos después de un tiempo. Si todavía lo necesitas, empieza uno nuevo.</p>
        </AvisoAccion>
      );
      break;
    case 'decidido':
      contenido = (
        <AvisoAccion kicker={titulo(e.vista)} titulo={yaDecidido(e.decision)} destacada={DESTACADA_DECISION[e.decision]} salida={{ href: e.destino, texto: abrir(e.vista.t) }} />
      );
      break;
    case 'en_curso':
      contenido = (
        <AvisoAccion kicker={titulo(e.vista)} titulo="Estamos terminando este paso." salida={{ href: e.destino, texto: abrir(e.vista.t) }}>
          <p role="status" className="text-[15px] text-muted">{EN_CURSO} Vuelve a abrir el enlace en unos segundos.</p>
        </AvisoAccion>
      );
      break;
    case 'no_disponible':
      contenido = (
        <AvisoAccion kicker={titulo(e.vista)} titulo="Todavía no puedes responder desde aquí." salida={{ href: e.destino, texto: abrir(e.vista.t) }}>
          <p className="text-[15px] text-muted">Abre tu caso para ver en qué va.</p>
        </AvisoAccion>
      );
      break;
    case 'listo':
      contenido = (
        <ConfirmarAccion token={token} vista={e.vista} marcada={e.marcada} fija={e.fija} destino={e.destino} error={r === 'error'} />
      );
      break;
  }

  return <MarcoAccion glifo={glifo}>{contenido}</MarcoAccion>;
}
