import { NextResponse, type NextRequest } from 'next/server';
import { accionesCorreoActivas } from '@/lib/env';

// C6: la página de confirmación /a/[token] solo se sirve con GET. Un HEAD (filtros de correo, prefetch de
// vistas previas) responde aquí mismo, sin renderizar la página ni leer nada: no ejecuta ni escribe, y no deja
// errores del renderizado con la ruta (y el token) en los registros. Cualquier otro método: 405.
// R9: sin ACTION_TOKEN_SECRET válido (o con uno de menos de 32 caracteres) la capacidad no existe: 404 a todo.
// La regla es la del lector de entorno (`accionesCorreoActivas`, solo lee `process.env`, disponible aquí).
const CABECERAS = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

export function middleware(peticion: NextRequest): NextResponse | undefined {
  if (!accionesCorreoActivas()) {
    return peticion.method === 'GET' ? undefined : new NextResponse(null, { status: 404, headers: CABECERAS });
  }
  if (peticion.method === 'GET') return undefined;
  if (peticion.method === 'HEAD') return new NextResponse(null, { status: 200, headers: CABECERAS });
  return new NextResponse(null, { status: 405, headers: { ...CABECERAS, Allow: 'GET, HEAD' } });
}

export const config = { matcher: '/a/:path*' };
