import type { NextConfig } from 'next';

// Higiene de los enlaces de caso (docs/spec/v2/04-mis-casos.md §3, EV-49): el enlace ES el acceso al caso.
// No se indexa y no se filtra por el Referer al seguir un enlace externo.
const ENLACE_PRIVADO = [
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return ['/caso/:id', '/caso/:id/:resto*', '/suscripcion/:id', '/a/:resto*'].map(source => ({ source, headers: ENLACE_PRIVADO }));
  },
};

export default nextConfig;
