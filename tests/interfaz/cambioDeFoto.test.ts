import { describe, expect, it } from 'vitest';
import { crearCambioDeFoto, type EstadoFoto } from '@/components/cambioDeFoto';
import { ErrorFoto } from '@/components/reducirFoto';

const archivo = (nombre: string) => new File(['x'], nombre, { type: 'image/jpeg' });

/** Una reducción que el caso de prueba termina a mano, para observar lo que pasa mientras demora. */
function reduccionManual() {
  const pendientes: { resolver: (f: File) => void; rechazar: (e: unknown) => void }[] = [];
  const reducir = () => new Promise<File>((resolver, rechazar) => pendientes.push({ resolver, rechazar }));
  return { reducir, pendientes };
}

function arrancar() {
  const { reducir, pendientes } = reduccionManual();
  const cambios: EstadoFoto[] = [];
  const cambio = crearCambioDeFoto(reducir, e => cambios.push(e));
  return { cambio, pendientes, cambios };
}

describe('cambioDeFoto', () => {
  it('la primera foto queda lista al terminar la reducción', async () => {
    const { cambio, pendientes } = arrancar();
    const espera = cambio.elegir(archivo('a.jpg'));
    expect(cambio.estado()).toEqual({ foto: null, preparando: true, motivo: null });
    const lista = archivo('ticket.jpg');
    pendientes[0]!.resolver(lista);
    await espera;
    expect(cambio.estado()).toEqual({ foto: lista, preparando: false, motivo: null });
  });

  it('al cambiar la foto, la anterior deja de valer mientras la nueva demora', async () => {
    const { cambio, pendientes, cambios } = arrancar();
    const primera = cambio.elegir(archivo('a.jpg'));
    const vieja = archivo('vieja.jpg');
    pendientes[0]!.resolver(vieja);
    await primera;
    expect(cambio.estado().foto).toBe(vieja);

    const segunda = cambio.elegir(archivo('b.jpg'));
    // Sin esperar nada: la foto vieja ya no está disponible para enviar.
    expect(cambio.estado()).toEqual({ foto: null, preparando: true, motivo: null });
    expect(cambios.at(-1)?.foto).toBeNull();

    const nueva = archivo('nueva.jpg');
    pendientes[1]!.resolver(nueva);
    await segunda;
    expect(cambio.estado().foto).toBe(nueva);
  });

  it('si la reducción de la nueva falla, no vuelve la foto anterior', async () => {
    const { cambio, pendientes } = arrancar();
    const primera = cambio.elegir(archivo('a.jpg'));
    pendientes[0]!.resolver(archivo('vieja.jpg'));
    await primera;

    const segunda = cambio.elegir(archivo('b.txt'));
    pendientes[1]!.rechazar(new ErrorFoto('no_es_imagen'));
    await segunda;
    expect(cambio.estado()).toEqual({ foto: null, preparando: false, motivo: 'no_es_imagen' });
  });

  it('un error que no es de foto se trata como archivo que no es imagen', async () => {
    const { cambio, pendientes } = arrancar();
    const espera = cambio.elegir(archivo('a.jpg'));
    pendientes[0]!.rechazar(new Error('otro'));
    await espera;
    expect(cambio.estado().motivo).toBe('no_es_imagen');
    expect(cambio.estado().foto).toBeNull();
  });

  it('si se elige otra antes de terminar, solo cuenta la última', async () => {
    const { cambio, pendientes } = arrancar();
    const primera = cambio.elegir(archivo('a.jpg'));
    const segunda = cambio.elegir(archivo('b.jpg'));
    const deLaSegunda = archivo('segunda.jpg');
    pendientes[1]!.resolver(deLaSegunda);
    await segunda;
    pendientes[0]!.resolver(archivo('primera.jpg'));
    await primera;
    expect(cambio.estado().foto).toBe(deLaSegunda);

    // Y un fallo tardío de la primera tampoco borra la segunda.
    const tercera = cambio.elegir(archivo('c.jpg'));
    const cuarta = cambio.elegir(archivo('d.jpg'));
    const deLaCuarta = archivo('cuarta.jpg');
    pendientes[3]!.resolver(deLaCuarta);
    await cuarta;
    pendientes[2]!.rechazar(new ErrorFoto('no_es_imagen'));
    await tercera;
    expect(cambio.estado()).toEqual({ foto: deLaCuarta, preparando: false, motivo: null });
  });
});
