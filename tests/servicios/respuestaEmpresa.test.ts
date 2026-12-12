// QA del 12-12, N1: «Me respondieron, pero no me sirve» no es «No me han respondido».
// La queja ante la autoridad y «Mis casos» dicen lo que de verdad pasó; nunca queda escrito un hecho falso.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Caso, SeguimientoPeticion } from '@/contracts';
import { casoV2Ejemplo } from '@/fakes/casosV2Ejemplo';
import { crearMensajero, responderSeguimiento } from '@/services';
import { escalamientoTrasEnvio } from '@/services/respuestaEmpresa';
import { obtenerModuloTipo } from '@/services/tipos';
import { armarEscalamiento } from '@/services/tipos/defecto/escalamiento';
import { conRespuestaEmpresa, textoEscalado } from '@/services/tipos/fraseRespuesta';
import { escalamientoVuelo } from '@/services/vuelos/escalamiento';
import { BUZON, PERSONA, crearBanco, type Banco } from './ayudas';

const URL_BASE = 'https://reclamolisto.test';
const FALSO = /no he recibido respuesta/;
const VERDAD = 'me respondió, pero su respuesta no resuelve el problema.';

async function enviado(b: Banco): Promise<string> {
  const { id } = await b.casoListo();
  await crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: URL_BASE, segundosSeguimiento: 60 }).aprobarYEnviar(id, 1, b.deps);
  return id;
}

describe('respuesta al seguimiento: sin respuesta y «no me sirve» son hechos distintos (N1)', () => {
  it('«Me respondieron, pero no me sirve»: escala, guarda el motivo y la queja dice que la empresa respondió', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    b.avanzar(61);
    const caso = await responderSeguimiento(id, 'no_sirve', b.deps);

    expect(caso).toMatchObject({ estado: 'escalado', seguimiento: { respuesta: 'no_sirve' } });
    expect(() => Caso.parse(caso)).not.toThrow();
    const texto = caso.escalamiento!.texto;
    expect(texto).toContain(`envié un reclamo por escrito a la empresa. La empresa ${VERDAD}`);
    expect(texto).not.toMatch(FALSO);
    // «Mis casos» tampoco dice «Sin respuesta».
    const resumen = obtenerModuloTipo(caso.tipo).resumen(caso, URL_BASE);
    expect(resumen.estadoTexto).toBe('La respuesta no te sirvió. Siguiente paso preparado');
    expect(await b.repo.leer(id)).toEqual(caso);
  });

  it('«No me han respondido»: la queja dice que no hubo respuesta, como antes', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    const caso = await responderSeguimiento(id, 'sin_respuesta', b.deps);

    expect(caso).toMatchObject({ estado: 'escalado', seguimiento: { respuesta: 'sin_respuesta' } });
    expect(caso.escalamiento!.texto).toMatch(/envié un reclamo por escrito a la empresa y no he recibido respuesta\./);
    expect(caso.escalamiento!.texto).not.toContain(VERDAD);
    expect(obtenerModuloTipo(caso.tipo).resumen(caso, URL_BASE).estadoTexto).toBe('Sin respuesta. Siguiente paso preparado');
  });

  it('«Sí, se resolvió» no toca la queja', async () => {
    const b = crearBanco();
    const id = await enviado(b);
    const antes = (await b.repo.leer(id))!.escalamiento;
    const caso = await responderSeguimiento(id, 'resuelto', b.deps);
    expect(caso.escalamiento).toEqual(antes);
  });

  it('la API acepta las tres respuestas y nada más', () => {
    for (const respuesta of ['resuelto', 'sin_respuesta', 'no_sirve']) expect(SeguimientoPeticion.safeParse({ respuesta }).success).toBe(true);
    for (const respuesta of ['pendiente', 'otra', '']) expect(SeguimientoPeticion.safeParse({ respuesta }).success).toBe(false);
  });

  it('la pantalla manda cada respuesta como lo que es', () => {
    const fuente = readFileSync('src/components/PantallaSeguimiento.tsx', 'utf8');
    // La última llamada a responder(…) antes de la etiqueta es la del botón que la lleva.
    const boton = (texto: string) => [...fuente.slice(0, fuente.lastIndexOf(texto)).matchAll(/responder\('(\w+)'\)/g)].at(-1)?.[1];
    expect(boton('Sí, se resolvió')).toBe('resuelto');
    expect(boton('No me han respondido')).toBe('sin_respuesta');
    expect(boton('Me respondieron, pero no me sirve')).toBe('no_sirve');
  });
});

describe('la queja de cada tipo, al escalar (N1)', () => {
  const HOY = '2026-12-12';
  const ENVIADO = '2026-12-15T18:00:00.000Z';
  const defecto = casoV2Ejemplo('defecto');
  const envio = { ...casoV2Ejemplo('defecto', { persona: PERSONA }).envio, enviadoEn: ENVIADO } as Caso['envio'];
  /** Un caso de cada tipo con la queja tal como la deja su plantilla al procesar: sin firma y con la fecha del día. */
  const casos = (): Caso[] => {
    const cobro = casoV2Ejemplo('cobro');
    const vuelo = casoV2Ejemplo('vuelo');
    const retracto = casoV2Ejemplo('plazos');
    return [
      { ...defecto, escalamiento: armarEscalamiento({ hechos: defecto.hechos!, derecho: defecto.derecho!, normas: [], nombre: '[Tu nombre]', hoy: HOY }) },
      { ...cobro, escalamiento: obtenerModuloTipo('cobro').escalamiento(cobro, HOY) },
      { ...vuelo, escalamiento: escalamientoVuelo({ vuelo: vuelo.vuelo!, hechos: defecto.hechos!, nombre: '[Tu nombre]', hoy: HOY }) },
      { ...retracto, escalamiento: obtenerModuloTipo('plazos').escalamiento(retracto, HOY) },
    ].map(c => ({ ...c, persona: PERSONA, envio }));
  };

  it('al procesar, todas dicen que no hubo respuesta: es lo único que se sabe entonces', () => {
    for (const c of casos()) expect(c.escalamiento!.texto, c.tipo).toMatch(FALSO);
  });

  it('con «sin respuesta» conservan esa frase; solo cambian el nombre y la fecha', () => {
    for (const c of casos()) {
      const texto = escalamientoTrasEnvio(c, 'sin_respuesta')!.texto;
      expect(texto, c.tipo).toMatch(FALSO);
      expect(texto, c.tipo).toContain(`Mi nombre es ${PERSONA.nombre}.`);
      expect(texto, c.tipo).toContain('El 15 de diciembre de 2026 envié ');
      expect(texto, c.tipo).not.toContain('El 12 de diciembre de 2026 envié ');
    }
  });

  it('con «no me sirve», ninguna afirma que no hubo respuesta y todas dicen que la respuesta no resuelve', () => {
    for (const c of casos()) {
      const e = escalamientoTrasEnvio(c, 'no_sirve')!;
      expect(e.texto, c.tipo).not.toMatch(FALSO);
      expect(e.texto, c.tipo).toContain(`${c.tipo === 'vuelo' ? 'La aerolínea' : 'La empresa'} ${VERDAD}`);
      expect(e.texto.length, c.tipo).toBeLessThanOrEqual(2500);
      // Lo demás del trámite no cambia, y volver a aplicarla no cambia nada.
      expect({ ...e, texto: '' }, c.tipo).toEqual({ ...c.escalamiento!, texto: '' });
      expect(escalamientoTrasEnvio({ ...c, escalamiento: e }, 'no_sirve'), c.tipo).toEqual(e);
    }
  });

  it('la frase se arma en un solo lugar', () => {
    expect(conRespuestaEmpresa('El 12 envié un reclamo')).toBe('El 12 envié un reclamo y no he recibido respuesta.');
    expect(textoEscalado({ seguimiento: null })).toBe('Sin respuesta. Siguiente paso preparado');
  });

  it('solo toca el nombre, la fecha del envío y el cierre de la frase: el resto del texto guardado queda igual', () => {
    const guardado = { ...defecto.escalamiento!, texto: 'Mi nombre es [Tu nombre]. El 21 de noviembre de 2026 compré una pantalla.\n\nEl 12 de diciembre de 2026 envié un reclamo por escrito a la empresa y no he recibido respuesta.\n\nSolicito una solución.' };
    const caso = { ...defecto, persona: PERSONA, envio, escalamiento: guardado };
    expect(escalamientoTrasEnvio(caso, 'no_sirve')!.texto).toBe(
      `Mi nombre es ${PERSONA.nombre}. El 21 de noviembre de 2026 compré una pantalla.\n\nEl 15 de diciembre de 2026 envié un reclamo por escrito a la empresa. La empresa ${VERDAD}\n\nSolicito una solución.`,
    );
    // Sin firma ni envío registrados no hay con qué completar: queda tal cual.
    const sinDatos = { ...defecto, persona: null, envio: null, escalamiento: guardado };
    expect(escalamientoTrasEnvio(sinDatos, 'sin_respuesta')).toBe(guardado);
    expect(escalamientoTrasEnvio({ ...sinDatos, escalamiento: null }, 'no_sirve')).toBeNull();
  });
});
