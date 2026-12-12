// Agentes reales del paquete 1 (docs/spec/03-agentes.md). `crearAgentes` recibe los modelos, de modo
// que las pruebas pasan modelos simulados; `agentes` usa los de Anthropic con las variables de entorno.
import { anthropic } from '@ai-sdk/anthropic';
import type { Modelos } from './comun';
import { crearDerechos } from './derechos';
import { crearDetective, type OpcionesDetective } from './detective';
import { crearEscucha } from './escucha';
import { crearLector } from './lector';
import { crearLectorMovimientos } from './lectorMovimientos';
import { crearLectorPase } from './lectorPase';
import { crearRedactor } from './redactor';
import { crearRevisor } from './revisor';
import type { Agentes } from './tipos';

export type { Modelos } from './comun';
export type { Agentes } from './tipos';

export const MODEL_MAIN_POR_DEFECTO = 'claude-sonnet-5-5';
export const MODEL_FAST_POR_DEFECTO = 'claude-haiku-5-5';

export function crearAgentes(modelos: Modelos, opciones: { detective?: OpcionesDetective } = {}): Agentes {
  return {
    escucha: crearEscucha(modelos.fast),
    lector: crearLector(modelos.main),
    lectorMovimientos: crearLectorMovimientos(modelos.main),
    lectorPase: crearLectorPase(modelos.main),
    derechos: crearDerechos(modelos.main),
    detective: crearDetective(modelos.main, opciones.detective),
    redactor: crearRedactor(modelos.main),
    revisor: crearRevisor(modelos.fast),
  };
}

/** Los modelos de Anthropic según `MODEL_MAIN` y `MODEL_FAST`. La clave se lee de `ANTHROPIC_API_KEY` al llamar. */
export function modelosDeEntorno(fuente: Record<string, string | undefined> = process.env): Modelos {
  return {
    main: anthropic(fuente.MODEL_MAIN?.trim() || MODEL_MAIN_POR_DEFECTO),
    fast: anthropic(fuente.MODEL_FAST?.trim() || MODEL_FAST_POR_DEFECTO),
  };
}

// Se arman en la primera llamada, no al importar: así el entorno ya está cargado.
let reales: Agentes | null = null;
const real = (): Agentes => (reales ??= crearAgentes(modelosDeEntorno()));

export const agentes: Agentes = {
  escucha: (e, c) => real().escucha(e, c),
  lector: (e, c) => real().lector(e, c),
  lectorMovimientos: (e, c) => real().lectorMovimientos!(e, c),
  lectorPase: (e, c) => real().lectorPase!(e, c),
  derechos: (e, c) => real().derechos(e, c),
  detective: (e, c) => real().detective(e, c),
  redactor: (e, c) => real().redactor(e, c),
  revisor: (e, c) => real().revisor(e, c),
};
