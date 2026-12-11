// Entrada del módulo que se copia al panel de Deska «Plazos del consumidor»
// (deska-panel/plazos/nucleo.js). El panel no tiene red ni empaquetador: el script
// scripts/generar-panel-plazos.ts empaqueta este archivo y una prueba exige que la copia
// del panel sea idéntica. No edites nucleo.js a mano: cambia el núcleo y vuelve a generar.
export { calcularPlazos, NORMAS_REQUERIDAS, TEXTO_YA_PASO } from './calcular';
export { NORMAS_TABLA } from './normas';
export { fechaLarga, montoConMoneda } from '@/lib/fechas';
