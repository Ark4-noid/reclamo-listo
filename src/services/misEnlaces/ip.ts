// IP para las cuotas de «Envíame mis enlaces» (10 R3): la que entrega la plataforma, nunca una cabecera
// que el cliente pueda fijar. En Vercel, `x-real-ip` la escribe el borde de la plataforma y reemplaza
// cualquier valor que mande el cliente. Fuera de Vercel no hay cabecera confiable: todas las peticiones
// comparten un mismo contador ('local'), que es lo seguro (nadie se salta la cuota cambiando cabeceras).
export function ipDePlataforma(peticion: Request, entorno: Record<string, string | undefined> = process.env): string {
  if (entorno.VERCEL === '1') {
    const ip = peticion.headers.get('x-real-ip')?.trim();
    if (ip) return ip;
  }
  return 'local';
}
