import { House } from 'lucide-react';
import { ChipEstado } from '@/components/ui/ChipEstado';
import { EnlaceBoton } from '@/components/ui/EnlaceBoton';
import { Tarjeta } from '@/components/ui/Tarjeta';
import { TituloPantalla } from '../caso/TituloPantalla';
import { CabezaEstado } from '../flujos/CabezaEstado';

/**
 * El pase se leyó bien, pero su aerolínea no está en la lista de canales. No es una foto ilegible:
 * se dice con honestidad que por ahora no está disponible y se ofrece volver al inicio. Sin carta ni cifra.
 */
export function AerolineaNoDisponible() {
  return (
    <Tarjeta className="mx-auto flex w-full max-w-[560px] animate-aparecer flex-col gap-4" data-aerolinea-no-disponible>
      <CabezaEstado agente="coordinador"><ChipEstado estado="problema" /></CabezaEstado>
      {/* «No disponible»: sin cursiva (regla de E.7). */}
      <TituloPantalla>Esta aerolínea todavía no está disponible</TituloPantalla>
      <p role="alert" className="text-lg text-pretty">
        Leímos tu pase, pero aún no conocemos un canal oficial de reclamos de esta aerolínea. Tu foto está bien: no
        hace falta subirla de nuevo.
      </p>
      <EnlaceBoton href="/" bloque>
        <House aria-hidden />
        Volver al inicio
      </EnlaceBoton>
    </Tarjeta>
  );
}
