import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { variablesFuentes } from './fuentes';
import './globals.css';

export const metadata: Metadata = {
  title: 'Reclamo Listo',
  description: 'Sube una foto. Nosotros hacemos el trámite.',
  icons: {
    icon: [{ url: '/icono.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

// El modo oscuro sigue al sistema: sin interruptor ni preferencia guardada.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F7F5F0' },
    { media: '(prefers-color-scheme: dark)', color: '#0D1716' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={variablesFuentes}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
