import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { variablesFuentes } from './fuentes';
import './globals.css';

export const metadata: Metadata = {
  title: 'Reclamo Listo',
  description: 'Sube una foto. Nosotros hacemos el trámite.',
  icons: {
    // «?v=2»: los navegadores guardan el ícono por URL; así se descarta el de la marca anterior.
    icon: [
      { url: '/icono.svg?v=2', type: 'image/svg+xml' },
      { url: '/favicon.ico?v=2', sizes: '48x48' },
    ],
    apple: [{ url: '/apple-icon.png?v=2', sizes: '180x180', type: 'image/png' }],
  },
};

// El modo oscuro sigue al sistema: sin interruptor ni preferencia guardada.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F1E7' },
    { media: '(prefers-color-scheme: dark)', color: '#16130F' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={variablesFuentes}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
