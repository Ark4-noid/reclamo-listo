import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ID_CAMPO_CORREO, ID_CAMPO_NOMBRE, alEnter, camposPersona } from '@/components/aprobacion/camposPersona';

const tecla = (key: string, isComposing = false) => ({ key, preventDefault: vi.fn(), nativeEvent: { isComposing } });

afterEach(() => vi.unstubAllGlobals());

describe('teclado de «Tu nombre» y «Tu correo» en las aprobaciones (B1)', () => {
  it('Enter en «Tu nombre» pasa el foco a «Tu correo» y no escribe ni envía nada', () => {
    const focus = vi.fn();
    const getElementById = vi.fn((id: string) => (id === ID_CAMPO_CORREO ? { focus } : null));
    vi.stubGlobal('document', { getElementById });
    const alListo = vi.fn();
    const { nombre } = camposPersona(alListo);

    const enter = tecla('Enter');
    nombre.onKeyDown(enter);

    expect(enter.preventDefault).toHaveBeenCalledOnce();
    expect(getElementById).toHaveBeenCalledWith(ID_CAMPO_CORREO);
    expect(focus).toHaveBeenCalledOnce();
    expect(alListo).not.toHaveBeenCalled();
  });

  it('Enter en «Tu correo» aprueba; las demás teclas no hacen nada', () => {
    const alListo = vi.fn();
    const { correo } = camposPersona(alListo);

    const letra = tecla('a');
    correo.onKeyDown(letra);
    expect(letra.preventDefault).not.toHaveBeenCalled();
    expect(alListo).not.toHaveBeenCalled();

    const enter = tecla('Enter');
    correo.onKeyDown(enter);
    expect(enter.preventDefault).toHaveBeenCalledOnce();
    expect(alListo).toHaveBeenCalledOnce();
  });

  it('mientras se compone un carácter, Enter es del teclado', () => {
    const accion = vi.fn();
    const componiendo = tecla('Enter', true);
    alEnter(accion)(componiendo);
    expect(accion).not.toHaveBeenCalled();
    expect(componiendo.preventDefault).not.toHaveBeenCalled();
  });

  it('el celular muestra «Siguiente» en el nombre y «Enviar» en el correo', () => {
    const { nombre, correo } = camposPersona(() => undefined);
    expect(nombre).toMatchObject({ id: ID_CAMPO_NOMBRE, enterKeyHint: 'next', autoComplete: 'name' });
    expect(correo).toMatchObject({ id: ID_CAMPO_CORREO, enterKeyHint: 'send', type: 'email', autoComplete: 'email' });
  });

  it('todas las aprobaciones usan el mismo teclado: la común (ticket y vuelo) y la de cobros', () => {
    for (const archivo of ['src/components/aprobacion/TarjetaTuTurno.tsx', 'src/components/cobros/AprobacionCobro.tsx']) {
      const fuente = readFileSync(archivo, 'utf8');
      expect(fuente, archivo).toContain('{...campos.nombre}');
      expect(fuente, archivo).toContain('{...campos.correo}');
    }
  });
});
