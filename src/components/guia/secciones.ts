import type { ConfigEntrada } from '../entrada/motorEntrada';

export type SeccionId =
  | 'video' | 'que-es' | 'empezar' | 'kit-pruebas' | 'caminos' | 'equipo' | 'carta' | 'despues' | 'mis-casos' | 'privacidad' | 'deska' | 'preguntas';

/** Índice de la guía, en el orden de la página. El `id` es el ancla de cada sección. */
export const SECCIONES: readonly { id: SeccionId; titulo: string }[] = [
  { id: 'video', titulo: 'Video' },
  { id: 'que-es', titulo: 'Qué es Reclamo Listo' },
  { id: 'empezar', titulo: 'Cómo empezar' },
  { id: 'kit-pruebas', titulo: '¿No tienes un documento a mano?' },
  { id: 'caminos', titulo: 'Los caminos' },
  { id: 'equipo', titulo: 'Tu equipo' },
  { id: 'carta', titulo: 'Revisar y aprobar la carta' },
  { id: 'despues', titulo: 'Después de enviar' },
  { id: 'mis-casos', titulo: 'Mis casos' },
  { id: 'privacidad', titulo: 'Privacidad y límites' },
  { id: 'deska', titulo: 'Paneles de Deska' },
  { id: 'preguntas', titulo: 'Preguntas frecuentes' },
];

/** Lo que la guía necesita saber del entorno: qué caminos están encendidos y si se recupera por correo. */
export type ConfigGuia = ConfigEntrada & { recuperarPorCorreo: boolean };
