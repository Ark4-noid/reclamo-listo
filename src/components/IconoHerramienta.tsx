import {
  BookOpen, CalendarClock, ClipboardList, Eye, Globe, ListChecks, Mic, PenLine, ScanLine, Search,
  type LucideIcon,
} from 'lucide-react';
import type { Herramienta } from '@/contracts';

const ICONOS: Readonly<Record<Herramienta, LucideIcon>> = {
  transcribir: Mic,
  ver_imagen: ScanLine,
  consultar_ley: BookOpen,
  calcular_plazo: CalendarClock,
  buscar_web: Search,
  leer_pagina: Globe,
  directorio: ClipboardList,
  escribir: PenLine,
  validar: ListChecks,
  revisar: Eye,
  calcular_compensacion: CalendarClock,
  detectar_anomalias: ListChecks,
};

export function IconoHerramienta({ herramienta }: { herramienta: Herramienta }) {
  const Icono = ICONOS[herramienta];
  return <Icono aria-hidden className="size-4" strokeWidth={2.25} />;
}
