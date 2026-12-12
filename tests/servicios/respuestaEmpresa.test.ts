// QA del 12-12, N1: «Me respondieron, pero no me sirve» no es «No me han respondido».
// La queja ante la autoridad y «Mis casos» dicen lo que de verdad pasó; nunca queda escrito un hecho falso.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Caso, SeguimientoPeticion, type RespuestaEmpresa } from '@/contracts';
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

describe('plantillas de escalamiento de cada tipo (N1)', () => {
  const HOY = '2026-12-12';
  const defecto = casoV2Ejemplo('defecto');
  const textos = (respuesta?: RespuestaEmpresa): Record<string, string> => ({
    defecto: armarEscalamiento({ hechos: defecto.hechos!, derecho: defecto.derecho!, normas: [], nombre: 'Mariana Torres', hoy: HOY, respuesta }).texto,
    cobro: obtenerModuloTipo('cobro').escalamiento(casoV2Ejemplo('cobro'), HOY, respuesta).texto,
    vuelo: escalamientoVuelo({ vuelo: casoV2Ejemplo('vuelo').vuelo!, hechos: defecto.hechos!, nombre: 'Mariana Torres', hoy: HOY, respuesta }).texto,
    retracto: obtenerModuloTipo('plazos').escalamiento(casoV2Ejemplo('plazos'), HOY, respuesta).texto,
  });

  it('sin indicar el motivo (al procesar) o con «sin respuesta», dicen que no hubo respuesta', () => {
    for (const respuesta of [undefined, 'sin_respuesta'] as const) {
      for (const [tipo, texto] of Object.entries(textos(respuesta))) expect(texto, tipo).toMatch(FALSO);
    }
  });

  it('con «no me sirve», ninguna afirma que no hubo respuesta y todas dicen que la respuesta no resuelve', () => {
    for (const [tipo, texto] of Object.entries(textos('no_sirve'))) {
      expect(texto, tipo).not.toMatch(FALSO);
      expect(texto, tipo).toContain(VERDAD);
      expect(texto.length, tipo).toBeLessThanOrEqual(2500);
    }
    expect(textos('no_sirve').vuelo).toContain(`La aerolínea ${VERDAD}`);
  });

  it('la frase se arma en un solo lugar', () => {
    expect(conRespuestaEmpresa('El 12 envié un reclamo')).toBe('El 12 envié un reclamo y no he recibido respuesta.');
    expect(conRespuestaEmpresa('El 12 envié un reclamo', 'no_sirve')).toBe(`El 12 envié un reclamo. La empresa ${VERDAD}`);
    expect(textoEscalado({ seguimiento: null })).toBe('Sin respuesta. Siguiente paso preparado');
  });

  it('si el módulo no puede rearmar la queja, el texto guardado se corrige para no afirmar un hecho falso', () => {
    const guardado = { ...defecto.escalamiento!, texto: 'Mi nombre es Ana. El 12 de diciembre de 2026 envié un reclamo por escrito a la empresa y no he recibido respuesta.\n\nSolicito una solución.' };
    // Sin envío registrado no hay fecha con la que rearmar: se usa el texto guardado.
    const caso = { ...defecto, envio: null, escalamiento: guardado };
    expect(escalamientoTrasEnvio(caso, 'sin_respuesta')).toEqual(guardado);
    const corregido = escalamientoTrasEnvio(caso, 'no_sirve')!;
    expect(corregido.texto).not.toMatch(FALSO);
    expect(corregido.texto).toContain(`a la empresa. La empresa ${VERDAD}\n\nSolicito una solución.`);
    expect(escalamientoTrasEnvio({ ...caso, escalamiento: null }, 'no_sirve')).toBeNull();
  });
});
