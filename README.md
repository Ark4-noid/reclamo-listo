# Reclamo Listo

Agentes de IA que convierten un relato (escrito o por voz) y la foto de un ticket en un reclamo de consumo enviado, con seguimiento. México primero; Chile, condicionado.

Proyecto para la Deskathon 2026 («Agentes para todos»), equipo Shinsekai. La especificación completa está en [`docs/spec/`](docs/spec/README.md).

## Correr en local sin claves (`USE_FAKES=1`)

Requiere Node 20.12 o superior.

```sh
npm ci
USE_FAKES=1 npm run dev          # PowerShell: $env:USE_FAKES=1; npm run dev
```

Con `USE_FAKES=1` no hace falta ninguna otra variable: el orquestador falso reproduce la corrida del caso de México con pausas, los casos viven en memoria del proceso y el correo se imprime en la consola. Agrega `FOLLOWUP_SECONDS=60` para ver el paso a «toca seguimiento» en un minuto.

El correo falso aplica la misma regla que el real: solo «sale» hacia el buzón de demostración y los correos de `ALLOWED_RECIPIENTS`. Sin esa variable, la persona no recibe copia ni aviso de seguimiento; para verlos en local, agrega `ALLOWED_RECIPIENTS=<el correo que uses en el formulario>`.

Recorrido por la API, con los fixtures de `demo/mx/`:

```sh
B=http://localhost:3000
curl -X POST $B/api/casos -F nombre='Mariana Torres' -F correo=mariana@example.com -F pais=MX \
  -F "relato=<demo/mx/relato.txt" -F "boleta=@demo/mx/ticket-coppel.png;type=image/png"     # 201 { id }
curl -X POST $B/api/casos/<id>/procesar                                                     # 202 { runId }
curl "$B/api/casos/<id>?desde=0"                                                            # sondeo: caso + eventos
curl -X POST $B/api/casos/<id>/aprobar -H 'content-type: application/json' -d '{"cartaVersion":1}'
curl -X POST $B/api/casos/<id>/seguimiento -H 'content-type: application/json' -d '{"respuesta":"sin_respuesta"}'
```

Los servicios falsos no sirven en Vercel (cada petición puede caer en otra instancia): el despliegue usa siempre servicios reales.

## Con servicios reales

Copia `.env.example` como `.env.local` y completa los valores (`docs/spec/06-api-y-contratos.md`, sección 6). El entorno se valida al iniciar el servidor (`src/instrumentation.ts`): si falta una variable obligatoria o `EMAIL_MODE` no es `demo`, la aplicación no arranca (toda petición responde 500) y el registro nombra las variables, nunca sus valores. `next build` no exige claves.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Tipos |
| `npm test` | Vitest: contratos, fechas, repositorio y flujo completo de rutas con servicios falsos |
| `npm run humo` | Prueba de humo **real** contra Anthropic, Upstash, Resend y ElevenLabs. Lee `.env.local`; imprime ✓, ◐ (parcial) o ✗ con el motivo por cada punto y nunca muestra valores. La transcripción solo da ✓ con `demo/mx/nota-de-voz.*` |
| `npm run caso -- demo/mx` | Corre `procesarCaso` (el orquestador real) sobre los fixtures de la carpeta, con repositorio en memoria: imprime los eventos a medida que llegan, la duración por etapa, la total y el caso final. Sale con error si la corrida falla o pasa de 100 s. `--hoy=AAAA-MM-DD` fija el día |

## Carpetas

| Carpeta | Contenido | Dueño |
|---|---|---|
| `src/contracts/` | Esquemas Zod, tipos, eventos, transiciones, errores, `textoCarta` | Integrador |
| `src/lib/` | `env`, `container`, `ids`, `paises`, `fechas`, `http` | Integrador |
| `src/fakes/` | Caso de ejemplo de México, orquestador y servicios falsos | Integrador |
| `src/app/api/` | Rutas delgadas: validan, llaman al contenedor, devuelven la forma de error acordada | Paquete 3 |
| `src/orchestrator/`, `src/legal/` | Archivos de arranque («no implementado») | Paquete 1 |
| `src/services/` | Archivo de arranque («no implementado») | Paquete 3 |
| `src/app/(sitio)/` | Marcador de posición de la interfaz | Paquete 2 |
| `demo/mx/` | `relato.txt`, `ticket-coppel.png`, `caso-esperado.json` | Paquete 4 |

Nadie cambia `src/contracts/`, `src/lib/`, `src/fakes/`, `scripts/` ni la configuración de la raíz sin pasar por el integrador (`docs/spec/07-plan-construccion.md`, sección 9).
