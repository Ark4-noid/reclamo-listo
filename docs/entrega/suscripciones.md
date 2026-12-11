# «Cancela a tiempo»: demo y prueba de punta a punta (paquete N4)

Módulo de suscripciones, detrás de `SUSCRIPCIONES=1` (apagada en producción). Spec: `docs/spec/suscripciones/`.

## Caso de demo

| Dato | Valor |
|---|---|
| Persona | Mariana Torres, el mismo correo del caso de reclamos |
| Servicio | **Cine Demo** (ficticio, sin logotipos) |
| Plan y cobro | Estándar · $149.00 MXN al mes |
| Prueba gratis | 7 días desde el 12 de diciembre de 2026; primer cobro el 19 |
| Captura | [`demo/suscripcion/bienvenida-cine-demo.png`](../../demo/suscripcion/bienvenida-cine-demo.png) |

La captura sale de `demo/suscripcion/bienvenida-cine-demo.html` (390 px de ancho, a doble densidad: 780 px). El texto es el de `05-video.md`, sección 2. Revisada a la vista: sin logotipos ni marcas reales, con el servicio, el plan, el monto, la fecha de inicio, los 7 días y la fecha del cobro legibles.

## Prueba de punta a punta

`tests/e2e/suscripcion.spec.ts`, archivo nuevo. No se modificó ninguna prueba existente.

```sh
USE_FAKES=1 SUSCRIPCIONES=1 E2E_SUSCRIPCIONES=1 npm run e2e
```

Qué se omite lo deciden solo dos variables de la terminal; la prueba nunca lo deduce de una respuesta del servidor.

| Variables | Qué corre |
|---|---|
| Sin `SUSCRIPCIONES` | Solo reclamos. El archivo de suscripciones se omite entero |
| `SUSCRIPCIONES=1`, sin `E2E_SUSCRIPCIONES` | Solo reclamos, con el módulo encendido en el servidor (regresión con la bandera encendida) |
| `SUSCRIPCIONES=1 E2E_SUSCRIPCIONES=api` | Reclamos y la parte por API de suscripciones. Para mientras las pantallas de N2 no estén en `main` |
| `SUSCRIPCIONES=1 E2E_SUSCRIPCIONES=1` | Todo, con cero omisiones. Una ruta o una pantalla ausente hace fallar la prueba |

| Prueba | Qué cubre |
|---|---|
| API · registrar → vigilando → aviso → cancelar dos veces a la vez | CS-01, CS-06, CS-09, CS-10, CS-11; una sola corrida con dos `procesar`; orden de eventos |
| API · «Mantener» desde vigilando | CS-11, CS-12 |
| API · fecha del cobro escrita por la persona | CS-04 (la parte de la corrida) |
| API · errores con la forma acordada | 404 y 400 |
| API · crear suscripciones no gasta el límite de reclamos | CS-15 (una creación de cada tipo; el agotamiento lo prueba N3) |
| Navegador · registrar → tablero → vigilando → cambia sola → Cancelar con doble toque → solicitud enviada | CS-03, CS-07, CS-10, rótulo de tiempo adelantado, 390 px sin desborde |
| Navegador · «Decidir ahora» y «Mantener» | Caso corto |
| Navegador · registro que no existe | Pantalla 4.8 |

## Estado

| Fecha | Qué | Resultado |
|---|---|---|
| 11 de diciembre | e2e de reclamos con la bandera apagada | 15 de 15 (8 de suscripciones omitidas) |
| 11 de diciembre | e2e de reclamos con la bandera encendida, sin `E2E_SUSCRIPCIONES` | 15 de 15 (8 de suscripciones omitidas) |
| 11 de diciembre | Con las rutas de N3 en `main` (PR #38): `SUSCRIPCIONES=1 E2E_SUSCRIPCIONES=api` | Las 5 pruebas por API de suscripciones pasan contra las rutas reales con falsos. Suite completa: 20 de 20 en una corrida; en otra falló una vez `api.spec.ts` «recargar a mitad de la corrida» (reclamos) y no se repitió |
| pendiente | **A1**: el e2e pasa de registrar a «Solicitud enviada» en `main` | — |
| pendiente | Ventana de integración: tres corridas reales y regresión real de reclamos | — |

## Tiempo adelantado en el e2e

`playwright.config.ts` fija `FOLLOWUP_SECONDS=15` y ese valor manda sobre el de la terminal. La prueba no depende del número: lee `aviso.segundosAdelanto` y `aviso.instante` del registro. Con 15 s el recorrido del navegador tarda unos 12 s más que con 3.
