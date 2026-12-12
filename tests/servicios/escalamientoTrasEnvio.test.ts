// QA del 12-12, N1b: la queja para la autoridad se arma al procesar, antes de la firma. Al enviar se completa
// con el nombre con que firmó la persona y la fecha en que salió la carta.
import { describe, expect, it } from 'vitest';
import { resultadoEjemplo } from '@/fakes';
import { crearMensajeroFalso } from '@/fakes/mensajeroFalso';
import { crearMensajero, responderSeguimiento } from '@/services';
import { BUZON, PERSONA, T0, crearBanco, type Banco } from './ayudas';

const URL_BASE = 'https://reclamolisto.test';
const DIA = 86_400;

/** Caso listo para aprobar SIN persona: la queja se armó con el marcador «[Tu nombre]» y la fecha del procesamiento. */
async function listoSinFirma(b: Banco): Promise<string> {
  const { id } = await b.repo.crear({
    persona: null, pais: 'MX', relatoEscrito: 'Compré una pantalla y dejó de encender.',
    boleta: { mime: 'image/png', bytes: new Uint8Array([137, 80, 78, 71, 1, 2, 3]) }, audio: null,
  });
  const corrida = await b.repo.iniciarCorrida(id);
  if (corrida.resultado !== 'iniciada') throw new Error('debía iniciar');
  await b.repo.cerrarCorrida(id, corrida.runId, { estado: 'listo_para_aprobar', cambios: resultadoEjemplo('[Tu nombre]') });
  return id;
}

const MENSAJEROS = {
  real: crearMensajero({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: URL_BASE, segundosSeguimiento: 60 }).aprobarYEnviar,
  falso: crearMensajeroFalso({ buzonDemo: BUZON, permitidos: [PERSONA.correo], urlBase: URL_BASE, segundosSeguimiento: 60 }).aprobarYEnviar,
};

describe('la queja se completa después de la firma (N1b)', () => {
  it('antes de aprobar lleva el marcador y la fecha del procesamiento', async () => {
    const b = crearBanco();
    const id = await listoSinFirma(b);
    const texto = (await b.repo.leer(id))!.escalamiento!.texto;
    expect(texto).toContain('Mi nombre es [Tu nombre].');
    expect(texto).toContain('El 12 de diciembre de 2026 envié un reclamo');
  });

  for (const [nombre, aprobarYEnviar] of Object.entries(MENSAJEROS)) {
    it(`mensajero ${nombre}: al enviar tres días después, queda el nombre firmado y la fecha del envío`, async () => {
      const b = crearBanco();
      const id = await listoSinFirma(b);
      b.avanzar(3 * DIA); // la persona aprueba el martes 15
      const { caso } = await aprobarYEnviar(id, 1, b.deps, PERSONA);

      expect(caso.envio!.enviadoEn).toBe(new Date(T0 + 3 * DIA * 1000).toISOString());
      const texto = caso.escalamiento!.texto;
      expect(texto).toContain(`Mi nombre es ${PERSONA.nombre}.`);
      expect(texto).not.toContain('[Tu nombre]');
      expect(texto).toContain('El 15 de diciembre de 2026 envié un reclamo por escrito a la empresa');
      expect(texto).not.toContain('El 12 de diciembre de 2026 envié');
      // Lo demás del trámite no cambia.
      expect(caso.escalamiento).toMatchObject({ organismo: 'PROFECO' });
      expect((await b.repo.leer(id))!.escalamiento).toEqual(caso.escalamiento);
    });
  }

  it('al escalar días después, la fecha sigue siendo la del envío y no la de la respuesta', async () => {
    const b = crearBanco();
    const id = await listoSinFirma(b);
    b.avanzar(3 * DIA);
    await MENSAJEROS.real(id, 1, b.deps, PERSONA);
    b.avanzar(10 * DIA);
    const caso = await responderSeguimiento(id, 'no_sirve', b.deps);
    expect(caso.escalamiento!.texto).toContain(`Mi nombre es ${PERSONA.nombre}.`);
    expect(caso.escalamiento!.texto).toContain('El 15 de diciembre de 2026 envié un reclamo por escrito a la empresa. La empresa me respondió');
  });
});
