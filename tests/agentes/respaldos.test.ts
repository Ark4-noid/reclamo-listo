// Canal de respaldo y regla «un descartado nunca es el canal final» (recorrido real, R-1 a R-3).
import { describe, expect, it } from 'vitest';
import { CanalReclamo } from '@/contracts';
import { buscarTienda } from '@/legal';
import { canalDeRespaldo, comprobarCanal, depurarDescartados, fuenteDelDirectorioSinLeer } from '@/orchestrator/respaldos';

const DIRECTORIO_COPPEL = buscarTienda('Coppel', 'MX')!.respaldo!;
const FUENTE_SIN_LEER = { valor: 'https://centrodeayuda.coppel.com/s/', motivo: 'Hoy no pudimos leerla de forma automática. El dato viene de nuestra revisión del 10 de diciembre de 2026.' };
const NO_ESCRITO = 'No aparece escrito en ninguna página oficial que hayamos abierto.';

describe('canal de respaldo del directorio', () => {
  it('R-1: el correo del directorio no queda entre los descartados, se escriba como se escriba', () => {
    const canal = canalDeRespaldo('Coppel', 'MX', [
      { valor: 'atencion@coppel.com', motivo: NO_ESCRITO },
      { valor: ' Atencion@Coppel.com ', motivo: NO_ESCRITO },
      { valor: 'quejas@coppel.com', motivo: NO_ESCRITO },
    ]);
    expect(CanalReclamo.parse(canal)).toMatchObject({ tipo: 'correo', correo: 'atencion@coppel.com', origen: 'directorio', verificado: true });
    expect(canal.descartados).toEqual([{ valor: 'quejas@coppel.com', motivo: NO_ESCRITO }]);
  });

  it('R-2: la fuente es la del directorio; si esta corrida no la pudo leer, el motivo dice de dónde viene el dato', () => {
    const canal = canalDeRespaldo('Coppel', 'MX', [
      { valor: 'https://www.coppel.com/contacto', motivo: 'No trae ningún correo.' },
      { valor: 'https://centrodeayuda.coppel.com/s/?language=es_MX', motivo: 'No cargó y solo mostró un error.' },
      { valor: 'https://centrodeayuda.coppel.com/s#contacto', motivo: 'No cargó.' },
    ]);
    expect(DIRECTORIO_COPPEL.verificadoEl).toBe('2026-12-10');
    expect(canal.fuenteUrl).toBe(DIRECTORIO_COPPEL.fuenteUrl);
    expect(canal.descartados).toEqual([FUENTE_SIN_LEER, { valor: 'https://www.coppel.com/contacto', motivo: 'No trae ningún correo.' }]);
    expect(fuenteDelDirectorioSinLeer(canal)).toBe(true);
    // Pasar otra vez por el validador no cambia nada.
    expect(comprobarCanal(canal, 'Coppel', 'MX')).toEqual(canal);
    expect(fuenteDelDirectorioSinLeer(canalDeRespaldo('Coppel', 'MX'))).toBe(false);
  });

  it('lo quitado no ocupa cupo: quedan hasta tres descartados reales', () => {
    const canal = canalDeRespaldo('Coppel', 'MX', [
      { valor: 'atencion@coppel.com', motivo: NO_ESCRITO },
      { valor: 'a@coppel.com', motivo: NO_ESCRITO },
      { valor: 'b@coppel.com', motivo: NO_ESCRITO },
      { valor: 'b@coppel.com', motivo: 'Repetido.' },
      { valor: 'c@coppel.com', motivo: NO_ESCRITO },
      { valor: 'd@coppel.com', motivo: NO_ESCRITO },
    ]);
    expect(canal.descartados.map(d => d.valor)).toEqual(['a@coppel.com', 'b@coppel.com', 'c@coppel.com']);
  });

  it('una tienda sin respaldo queda sin canal ni fuente, con sus descartados', () => {
    const canal = canalDeRespaldo('Walmart', 'MX', [{ valor: 'atencion@walmart.com.mx', motivo: NO_ESCRITO }]);
    expect(CanalReclamo.parse(canal)).toMatchObject({ tipo: 'no_encontrado', origen: 'ninguno', fuenteUrl: null, descartados: [{ valor: 'atencion@walmart.com.mx' }] });
  });

  it('R-3: los motivos con tecnicismos pasan a una frase llana y las direcciones pierden la consulta', () => {
    const canal = canalDeRespaldo('Coppel', 'MX', [
      { valor: 'https://www.coppel.com/ayuda?language=es_MX#top', motivo: 'La página respondió 403.' },
      { valor: 'https://www.coppel.com/contacto', motivo: 'Solo mostró un error de CSS.' },
      { valor: 'quejas@coppel.com', motivo: 'El servidor devolvió un timeout.' },
    ]);
    expect(canal.descartados).toEqual([
      { valor: 'https://www.coppel.com/ayuda', motivo: 'No pudimos abrir esa página.' },
      { valor: 'https://www.coppel.com/contacto', motivo: 'No pudimos abrir esa página.' },
      { valor: 'quejas@coppel.com', motivo: 'No pudimos confirmarlo en el sitio oficial de la tienda.' },
    ]);
  });
});

describe('comprobarCanal: ningún descartado es el canal final', () => {
  const base = {
    tipo: 'correo', correo: 'atencion@coppel.com', urlFormulario: null, nombreCanal: 'Atención a clientes Coppel',
    fuenteUrl: 'https://www.coppel.com/contacto', fuenteTitulo: 'Contacto', verificado: true, origen: 'busqueda', notas: null,
  };

  it('canal por búsqueda aceptado: se quitan su correo y su página fuente', () => {
    const canal = comprobarCanal({
      ...base,
      descartados: [
        { valor: 'atencion@coppel.com', motivo: NO_ESCRITO },
        { valor: 'https://www.coppel.com/contacto/', motivo: 'No cargó.' },
        { valor: 'quejas@coppel.com', motivo: NO_ESCRITO },
      ],
    }, 'Coppel', 'MX');
    expect(canal).toMatchObject({ origen: 'busqueda', correo: 'atencion@coppel.com' });
    expect(canal.descartados).toEqual([{ valor: 'quejas@coppel.com', motivo: NO_ESCRITO }]);
  });

  it('formulario aceptado: su dirección no queda entre los descartados', () => {
    const formulario = 'https://www.walmart.com.mx/contacto/reclamos';
    const canal = comprobarCanal({
      ...base, tipo: 'formulario', correo: null, urlFormulario: formulario, fuenteUrl: 'https://www.walmart.com.mx/ayuda',
      descartados: [{ valor: `${formulario}?origen=ayuda`, motivo: 'No lo enlaza ninguna página.' }],
    }, 'Walmart', 'MX');
    expect(canal).toMatchObject({ tipo: 'formulario', urlFormulario: formulario, descartados: [] });
  });

  it('canal que el modelo dice «del directorio»: se usa el del directorio real y su correo no se descarta', () => {
    const canal = comprobarCanal({
      ...base, origen: 'directorio', fuenteUrl: 'https://centrodeayuda.coppel.com/s/?language=es_MX',
      descartados: [
        { valor: 'atencion@coppel.com', motivo: NO_ESCRITO },
        { valor: 'https://centrodeayuda.coppel.com/s/?language=es_MX', motivo: 'No cargó y solo mostró un error.' },
      ],
    }, 'Coppel', 'MX');
    expect(canal).toMatchObject({ origen: 'directorio', correo: DIRECTORIO_COPPEL.correo, fuenteUrl: DIRECTORIO_COPPEL.fuenteUrl, descartados: [FUENTE_SIN_LEER] });
  });

  it('candidato no confirmado igual al correo del directorio: no se anota como descartado', () => {
    const canal = comprobarCanal({ ...base, verificado: false, descartados: [] }, 'Coppel', 'MX');
    expect(canal).toMatchObject({ origen: 'directorio', correo: 'atencion@coppel.com', descartados: [] });
  });
});

describe('depurarDescartados', () => {
  it('deja intacto lo que no coincide con el canal y no cambia los motivos llanos', () => {
    const canal = canalDeRespaldo('Coppel', 'MX', [{ valor: 'Teléfono 800 220 7735', motivo: 'Es un teléfono, no un canal escrito.' }]);
    expect(depurarDescartados(canal)).toEqual(canal);
    expect(canal.descartados).toEqual([{ valor: 'Teléfono 800 220 7735', motivo: 'Es un teléfono, no un canal escrito.' }]);
  });
});
