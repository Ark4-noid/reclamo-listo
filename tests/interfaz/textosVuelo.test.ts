// QA en producción: la aprobación de vuelo decía «no a la tienda» y «la ley de protección al consumidor».
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AVISO_LEGAL, NORMA_CARTA_VUELO, avisoLegalDe, conMayuscula, destinatarioDe, nombreFotoDe } from '@/contracts';
import { NORMAS_VUELOS_MX } from '@/legal/vuelos.mx';

const fuente = (ruta: string) => readFileSync(join(process.cwd(), 'src', ruta), 'utf8');

describe('textos del vuelo en las pantallas compartidas', () => {
  it('el aviso legal del vuelo nombra la norma que cita su carta, y el de consumo no cambia', () => {
    expect(avisoLegalDe('vuelo')).toContain('La carta cita el artículo 47 Bis de la Ley de Aviación Civil para respaldar tu petición');
    expect(avisoLegalDe('vuelo')).not.toContain('protección al consumidor');
    expect(avisoLegalDe('boleta')).toBe(AVISO_LEGAL);
    expect(AVISO_LEGAL).toBe('Reclamo Listo no es un estudio de abogados y esto no es asesoría legal. '
      + 'La carta cita la ley de protección al consumidor para respaldar tu petición, '
      + 'pero no reemplaza la opinión de un abogado. Tú decides si la envías.');
  });

  it('la norma del aviso es la de src/legal (L0): artículo 47 Bis de la Ley de Aviación Civil', () => {
    expect(NORMAS_VUELOS_MX.length).toBeGreaterThan(0);
    for (const n of NORMAS_VUELOS_MX) {
      expect(n.articulo).toMatch(/^artículo 47 Bis\b/);
      expect(NORMA_CARTA_VUELO).toBe(`el artículo 47 Bis de la ${n.ley}`);
    }
  });

  it('a quién va y cómo se llama la foto: la aerolínea y el pase en un vuelo; la tienda y el ticket en lo demás', () => {
    expect(destinatarioDe('vuelo')).toBe('la aerolínea');
    expect(conMayuscula(destinatarioDe('vuelo'))).toBe('La aerolínea');
    expect(destinatarioDe('boleta')).toBe('la tienda');
    expect(nombreFotoDe('vuelo')).toBe('pase');
    expect(nombreFotoDe('boleta')).toBe('ticket');
  });

  it('las pantallas, el PDF y el canal ya no fijan «la tienda», el ticket ni el aviso de consumo', () => {
    for (const ruta of ['components/PantallaAprobacion.tsx', 'components/PantallaEnviado.tsx', 'components/BloqueCanal.tsx']) {
      const texto = fuente(ruta);
      expect(texto, ruta).not.toMatch(/no a la tienda|Canal de la tienda|La tienda te respond|entregues en la tienda|ticket\.jpg/);
    }
    expect(fuente('components/PantallaAprobacion.tsx')).toContain('avisoLegalDe(caso.tipo)');
    expect(fuente('components/PantallaAprobacion.tsx')).toContain('tipo={caso.tipo}');
    expect(fuente('services/pdf.ts')).toContain('avisoLegalDe(caso.tipo)');
  });
});
