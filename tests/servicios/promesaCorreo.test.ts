// QA del 12-12, B2: la pantalla solo promete copia y recordatorio por correo si de verdad salieron.
// Se prueba con el mensajero real: lo que deja en el caso es lo que leen los textos.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recordatorioPorCorreo, textoCopia, textoRecordatorio } from '@/components/promesaCorreo';
import { ayudaCorreo } from '@/components/cobros/textosCobro';
import { crearMensajero } from '@/services';
import { BUZON, PERSONA, crearBanco } from './ayudas';

const URL_BASE = 'https://reclamolisto.test';

async function enviar(permitidos: string[]) {
  const b = crearBanco({ permitidos });
  const { id } = await b.casoListo();
  const { caso } = await crearMensajero({ buzonDemo: BUZON, permitidos, urlBase: URL_BASE }).aprobarYEnviar(id, 1, b.deps);
  return { caso, enviados: b.resend.enviados.map(e => e.mensaje) };
}

describe('promesa de correo honesta (B2)', () => {
  it('correo en la lista de permitidos: salió la copia y el recordatorio, y la pantalla lo dice', async () => {
    const { caso, enviados } = await enviar([PERSONA.correo]);
    expect(enviados[0]).toMatchObject({ to: BUZON, cc: PERSONA.correo });
    expect(enviados[1]).toMatchObject({ to: PERSONA.correo });

    expect(textoCopia(caso.envio!, PERSONA.correo)).toBe(`Te mandamos una copia a ${PERSONA.correo}.`);
    expect(recordatorioPorCorreo(caso.seguimiento!)).toBe(true);
    expect(textoRecordatorio(caso.seguimiento!)).toBe('Te recordamos revisar si te respondieron. Respondes desde el correo.');
  });

  it('correo fuera de la lista: no sale nada hacia la persona y la pantalla no promete correo', async () => {
    const { caso, enviados } = await enviar([]);
    // La regla de envío no cambia: una sola carta, al buzón de prueba, sin copia ni aviso.
    expect(enviados).toHaveLength(1);
    expect(enviados[0]).toMatchObject({ to: BUZON });
    expect(enviados[0]).not.toHaveProperty('cc');
    expect(caso).toMatchObject({ estado: 'enviado', envio: { copiaALaPersona: false }, seguimiento: { aviso: null } });

    const copia = textoCopia(caso.envio!, PERSONA.correo);
    const recordatorio = textoRecordatorio(caso.seguimiento!);
    expect(recordatorioPorCorreo(caso.seguimiento!)).toBe(false);
    for (const texto of [copia, recordatorio]) {
      expect(texto).not.toMatch(/te mandamos una copia a|desde el correo|te escribimos a/i);
      expect(texto).not.toContain(PERSONA.correo);
      expect(texto).toContain('«Mis casos»');
    }
    expect(copia).toBe('En esta demostración no te mandamos copia por correo. Tu carta queda en «Mis casos» y en el PDF.');
  });

  it('un recordatorio que no se pudo programar tampoco se promete', () => {
    const aviso = { estado: 'fallo', clave: 'aviso:x', idProveedor: null, en: null } as const;
    expect(recordatorioPorCorreo({ aviso })).toBe(false);
    expect(textoRecordatorio({ aviso })).toContain('«Mis casos»');
  });

  it('antes de aprobar no se promete copia ni recordatorio por correo: todavía no se sabe si saldrán', () => {
    for (const banco of [true, false]) {
      expect(ayudaCorreo(banco)).not.toMatch(/copia|te mandamos|te enviamos/i);
      expect(ayudaCorreo(banco)).toContain('El recordatorio queda en «Mis casos».');
    }
    const aprobacion = readFileSync('src/components/cobros/AprobacionCobro.tsx', 'utf8');
    expect(aprobacion).not.toContain('Te mandamos una copia');
  });

  it('las dos pantallas de enviado leen el resultado del envío en vez de afirmarlo', () => {
    for (const archivo of ['src/components/PantallaEnviado.tsx', 'src/components/cobros/EnviadoCobro.tsx']) {
      const fuente = readFileSync(archivo, 'utf8');
      expect(fuente, archivo).toContain('textoRecordatorio(seguimiento)');
      expect(fuente, archivo).toContain('textoCopia(envio, caso.persona.correo)');
      expect(fuente, archivo).not.toContain('Respondes desde el correo');
    }
    // La vía del banco solo dice «te mandamos una copia» cuando el envío la incluyó.
    expect(readFileSync('src/components/cobros/EnviadoCobro.tsx', 'utf8')).toMatch(/envio\.copiaALaPersona \? `Guardamos tu solicitud y te mandamos una copia/);
  });
});
