// Pase de abordar sin fecha de punta a punta, a 1280 px con axe (pendiente del PR #78).
import { test } from '@playwright/test';
import { capturar, sinDesbordeHorizontal, sinInfraccionesSerias } from '../e2e-entrada/apoyo';
import { paseSinFecha } from './apoyo';
import { carpetaCapturas } from '../apoyo/capturas';

test('pase sin fecha: se pregunta la fecha, se marca el campo que falló y termina con carta (1280 px)', async ({ page }) => {
  test.setTimeout(300_000);
  await paseSinFecha(page, async nombre => {
    await sinInfraccionesSerias(page, `${nombre} a 1280 px`);
    await sinDesbordeHorizontal(page);
    await capturar(page, { path: `${carpetaCapturas('v2-c8')}/sin-fecha-${nombre}-1280.png`, fullPage: true });
  });
});
