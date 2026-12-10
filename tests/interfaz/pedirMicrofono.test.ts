import { describe, expect, it } from 'vitest';
import { pedirMicrofono } from '@/components/pedirMicrofono';

function microfonoFalso() {
  const pistas = [{ detenida: false, stop() { this.detenida = true; } }, { detenida: false, stop() { this.detenida = true; } }];
  return { pistas, getTracks: () => pistas };
}

/** Un permiso que el caso de prueba concede o niega a mano, como la persona frente al aviso. */
function permisoPendiente() {
  let conceder!: (m: ReturnType<typeof microfonoFalso>) => void;
  let negar!: (e: unknown) => void;
  const promesa = new Promise<ReturnType<typeof microfonoFalso>>((res, rej) => { conceder = res; negar = rej; });
  return { pedir: () => promesa, conceder, negar };
}

describe('pedirMicrofono', () => {
  it('con el permiso concedido a tiempo entrega el micrófono con las pistas vivas', async () => {
    const permiso = permisoPendiente();
    const espera = pedirMicrofono(permiso.pedir, () => true);
    const microfono = microfonoFalso();
    permiso.conceder(microfono);
    expect(await espera).toEqual({ tipo: 'listo', microfono });
    expect(microfono.pistas.every(p => !p.detenida)).toBe(true);
  });

  it('si el permiso llega después de salir de la pantalla, detiene las pistas y no entrega nada', async () => {
    const permiso = permisoPendiente();
    let montado = true;
    const espera = pedirMicrofono(permiso.pedir, () => montado);

    montado = false; // el formulario se envió mientras el navegador preguntaba
    const microfono = microfonoFalso();
    permiso.conceder(microfono);

    expect(await espera).toEqual({ tipo: 'cancelada' });
    expect(microfono.pistas.every(p => p.detenida)).toBe(true);
  });

  it('sin permiso avisa que fue negado', async () => {
    const permiso = permisoPendiente();
    const espera = pedirMicrofono(permiso.pedir, () => true);
    permiso.negar(new Error('NotAllowedError'));
    expect(await espera).toEqual({ tipo: 'negado' });
  });

  it('si lo niegan después de salir, no hay nada que avisar', async () => {
    const permiso = permisoPendiente();
    let montado = true;
    const espera = pedirMicrofono(permiso.pedir, () => montado);
    montado = false;
    permiso.negar(new Error('NotAllowedError'));
    expect(await espera).toEqual({ tipo: 'cancelada' });
  });
});
