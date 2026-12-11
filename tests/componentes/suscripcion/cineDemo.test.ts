import { describe, expect, it } from 'vitest';
import {
  BASE_CINE_DEMO, PASOS_CANCELAR, ROTULO_DEMOSTRACION, TITULO_AYUDA, URL_CANCELAR, URL_PAUSAR,
} from '@/app/(demo)/demo/cine-demo/contenido';
import { CANAL_CANCELACION, URL_AYUDA_CINE_DEMO, URL_CANCELAR_CINE_DEMO, URL_PAUSAR_CINE_DEMO } from '@/fakes';

// La página de ayuda pinta estos textos tal cual. Aquí se comprueba que son los que el registro
// de ejemplo (y el Detective) espera encontrar escritos en ella.
describe('contenido de la página de ayuda de Cine Demo', () => {
  it('usa el dominio fijo del directorio, no el de la vista previa', () => {
    expect(`${BASE_CINE_DEMO}/ayuda`).toBe(URL_AYUDA_CINE_DEMO);
    expect(URL_CANCELAR).toBe(URL_CANCELAR_CINE_DEMO);
    expect(URL_PAUSAR).toBe(URL_PAUSAR_CINE_DEMO);
  });

  it('el enlace de cancelación del registro de ejemplo es el que publica la página', () => {
    expect(CANAL_CANCELACION.urlCancelacion).toBe(URL_CANCELAR);
    expect(CANAL_CANCELACION.descartados.map(d => d.valor)).toEqual([URL_PAUSAR]);
  });

  it('los pasos son los tres de la spec, iguales a los del registro de ejemplo', () => {
    expect(PASOS_CANCELAR).toEqual([
      'Entra a tu cuenta y abre «Membresía».',
      'Toca «Cancelar membresía».',
      'Confirma con «Finalizar cancelación».',
    ]);
    expect(CANAL_CANCELACION.pasos).toEqual(PASOS_CANCELAR);
  });

  it('el título es el que el registro guarda como fuente y el rótulo dice que el servicio no existe', () => {
    expect(TITULO_AYUDA).toBe(CANAL_CANCELACION.fuenteTitulo);
    expect(ROTULO_DEMOSTRACION).toBe('Página de demostración de Reclamo Listo. Cine Demo no existe.');
  });
});
