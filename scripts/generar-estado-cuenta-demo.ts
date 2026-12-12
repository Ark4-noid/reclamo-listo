// Genera demo/mx/estado-cuenta-banco-demo.png: estado de cuenta ficticio de «Banco Demo» (México, noviembre de 2026).
// Las medidas (560 × 420 px) son fijas: los dobles reconocen la demo por ellas (src/fakes/imagenesDemo.ts).
// Sin datos reales: cuenta «•••• 0000», saldo tapado, sin RFC, CLABE ni tarjeta.
// Los movimientos coinciden con ESTADO_CUENTA_DEMO_IMAGEN (src/services/tipos/cobro/demo.ts).
// Correr: npx tsx scripts/generar-estado-cuenta-demo.ts
import { chromium } from '@playwright/test';

const ANCHO = 560;
const ALTO = 420;
const SALIDA = 'demo/mx/estado-cuenta-banco-demo.png';

const FILAS: [string, string, string][] = [
  ['3 nov 2026', 'SUPER DEL VALLE', '$642.50 MXN'],
  ['7 nov 2026', 'GASOLINERA RUTA CINCO', '$800.00 MXN'],
  ['12 nov 2026', 'TIENDA CENTRO', '$1,299.00 MXN'],
  ['12 nov 2026', 'TIENDA CENTRO', '$1,299.00 MXN'],
  ['18 nov 2026', 'CINE DEMO', '$149.00 MXN'],
  ['24 nov 2026', 'FARMACIA SUR', '$215.90 MXN'],
];

const html = `<!doctype html><html lang="es"><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: ${ANCHO}px; height: ${ALTO}px; background: #fff; color: #1f2428; font: 14px/1.3 Arial, Helvetica, sans-serif; }
  .hoja { display: flex; flex-direction: column; height: 100%; border: 1px solid #c9cdd1; }
  header { display: flex; justify-content: space-between; align-items: baseline; background: #3d4b55; color: #fff; padding: 10px 16px; }
  header b { font-size: 20px; }
  .datos { padding: 8px 16px 6px; display: grid; gap: 2px; border-bottom: 1px solid #c9cdd1; }
  table { border-collapse: collapse; margin: 4px 16px 0; width: calc(100% - 32px); }
  th { text-align: left; font-weight: bold; color: #3d4b55; padding: 4px 0; border-bottom: 1px solid #c9cdd1; }
  td { padding: 4px 0; }
  .monto { text-align: right; white-space: nowrap; }
  footer { margin-top: auto; background: #fdf3c8; color: #3b3000; text-align: center; font-weight: bold; padding: 6px 8px; font-size: 13px; }
</style><body><div class="hoja">
  <header><b>Banco Demo</b><span>Estado de cuenta · DEMOSTRACIÓN</span></header>
  <div class="datos">
    <div>Sucursal Centro · Ciudad de México, México</div>
    <div>Periodo: 1 al 30 de noviembre de 2026</div>
    <div><b>Fecha de corte: 30 de noviembre de 2026</b></div>
    <div>Moneda: pesos mexicanos (MXN) · Cuenta: •••• 0000 · Saldo: [tapado]</div>
  </div>
  <table>
    <thead><tr><th>Fecha</th><th>Comercio</th><th class="monto">Monto</th></tr></thead>
    <tbody>${FILAS.map(([f, c, m]) => `<tr><td>${f}</td><td>${c}</td><td class="monto">${m}</td></tr>`).join('')}</tbody>
  </table>
  <footer>Documento de demostración · Banco Demo es un banco ficticio</footer>
</div></body></html>`;

const navegador = await chromium.launch();
try {
  const pagina = await navegador.newPage({ viewport: { width: ANCHO, height: ALTO }, deviceScaleFactor: 1 });
  await pagina.setContent(html);
  await pagina.screenshot({ path: SALIDA, clip: { x: 0, y: 0, width: ANCHO, height: ALTO } });
  console.log(`Listo: ${SALIDA} (${ANCHO} × ${ALTO} px)`);
} finally {
  await navegador.close();
}
