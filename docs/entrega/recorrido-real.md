# Recorrido en el navegador contra producción (servicios reales)

> **Histórico:** describe el ensayo o informe del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Las pruebas, errores y banderas de producción descritos corresponden a ese momento.

10 de diciembre de 2026. Dos corridas, y solo dos, del flujo núcleo en `https://reclamo-listo-omega.vercel.app`, en Chromium a 390 px (Pixel 7), con `demo/mx` (relato escrito y `ticket-coppel.png`). Persona: Mariana Torres con un correo de `example.com`, que no está entre los destinatarios permitidos: no recibe copia ni recordatorio.

Se hizo con un script suelto de Playwright, fuera de la suite: [`demo/recorrido/recorrido-real.mjs`](../../demo/recorrido/recorrido-real.mjs). No toca `playwright.config.ts` ni las pruebas con servicios falsos. **Cada corrida crea un caso y envía un correo real al buzón de demostración**: no se repite sin necesidad.

```sh
node demo/recorrido/recorrido-real.mjs <dirección> <carpeta de salida> <raíz del repositorio> [recargar]
```

El script guarda las capturas y una bitácora fuera del repositorio. En todo lo que escribe sustituye el correo del buzón de demostración y tapa en las capturas ese correo y el enlace del caso.

## Resultado

| | Corrida 1 | Corrida 2 (con recarga a mitad) |
|---|---|---|
| Del toque en «Hacer mi reclamo» a la pantalla de aprobación | 24,3 s | 23,6 s |
| Eventos de la corrida | 26, en orden | igual |
| Llamadas a `procesar` desde la página | una (`202`) | una (`202`); la recarga no llamó de nuevo |
| Aprobar con doble toque | una llamada (`200`), 2,9 s | una llamada (`200`), 2,4 s |
| Correo | `hecho`, al buzón de demostración | igual |
| PDF antes y después de aprobar | mismos bytes | mismos bytes |
| Texto para Profeco copiado | igual al guardado | igual al guardado |
| Ancho de página en todas las pantallas | 390 px, sin desborde | igual |
| Errores en la consola del navegador o peticiones fallidas | ninguno | ninguno |
| Términos técnicos de la lista de CA-19 en pantalla | ninguno | ninguno |

Lo que se comprobó y está bien:

- **Tablero.** Los seis agentes aparecen con sus pasos en vivo y en el orden real: Lector y Escucha a la vez; Derechos («Consultando la base legal de México: 7 normas verificadas», «Calculando el plazo: hasta el 23 de enero de 2027») junto al Detective («Leyendo centrodeayuda.coppel.com: Centro de Ayuda», «Consultando nuestro directorio de tiendas»); Redactor y Revisor. Los tres traspasos se leen bien. Cada etapa se pliega con su resumen y «Ver el detalle» la vuelve a abrir.
- **Recarga a mitad.** La página recupera lo ya hecho y sigue; no inicia otra corrida.
- **Aprobación.** Lo que entendimos (Coppel, pantalla, 21 de noviembre de 2026, $8,999.00), arts. 82, 92 y 93 con «Ver la ley», límite 23 de enero de 2027, canal, aviso de modo demostración, carta completa, «Revisada», «Ver PDF» y «El 17 de diciembre te recordamos revisar si te respondieron» (5 días hábiles desde el jueves 10).
- **Enviado.** Línea de tiempo, destinatario (el buzón de demostración), asunto, adjuntos, «Te responden a», «Descargar PDF», enlace para volver.
- **PDF.** Una página, con tildes y comillas correctas, datos de la compra, carta, firma y aviso legal. La fecha es la de la carta.
- **Profeco.** Texto con los datos del caso y `[TU DOMICILIO]`, lista de adjuntos, pasos, «Copiar texto» y «Ir a Concilianet» en otra pestaña. El enlace guardado vuelve a abrir el caso en esa pantalla.

## Defectos

Ninguno crítico: el flujo núcleo se completa las dos veces.

| # | Gravedad | Pantalla | Qué pasa | Dueño |
|---|---|---|---|---|
| R-1 | **[IMPORTANTE]** | Aprobación · «A dónde va» → «Lo que descartamos» | El canal elegido es `atencion@coppel.com` y la misma dirección aparece entre los descartados con «No aparece escrito en ninguna página oficial que hayamos abierto». Se repite en las dos corridas. Ver `capturas-real/07-aprobacion-descartados.png` | Paquete 1 |
| R-2 | **[IMPORTANTE]** | Aprobación · «A dónde va» | Dice «De nuestro directorio, verificado en: centrodeayuda.coppel.com» y, justo debajo, entre los descartados está `https://centrodeayuda.coppel.com/s/?language=es_MX` con «No cargó y solo mostró un error». La persona lee que la fuente que verifica el canal es una página que no cargó | Paquete 1 (dato) y paquete 2 (texto) |
| R-3 | [MENOR] | Aprobación · «Lo que descartamos» | Los motivos los escribe el modelo y traen términos técnicos: «la página respondió 403», «un error de CSS», direcciones con `?language=es_MX`. CA-19 pide lenguaje sin tecnicismos | Paquete 1 |
| R-4 | [MENOR] | Enviado y Profeco · «Descargar PDF» | El archivo se descarga como `reclamo-coppel.pdf`. La pantalla, el correo y la lista de Profeco lo llaman `reclamo.pdf` («Carta de reclamo en PDF (reclamo.pdf)») | Paquete 3 (ruta del PDF) o paquete 2 (texto) |
| R-5 | [MENOR] | Tablero · etapa «Escribir» | Redactor y Revisor pasan en unos 2,5 s: sus pasos («Comparando monto, fecha y citas…», «Revisando el tono…») se ven menos de un segundo antes de que la etapa se pliegue y cambie la pantalla. En el video casi no se alcanzan a leer | Paquete 2 |
| R-6 | [MENOR] | Enviado | «Hoy, 22:15» usa la hora del navegador; la fecha de la carta usa la del país. Con el navegador en otra zona horaria no coinciden (en México sí) | Paquete 2 |

### R-1 y R-2: cómo se lee el Detective

En el tablero se lee bien: abre el Centro de Ayuda de Coppel, consulta el directorio y termina con «Usé el canal de nuestro directorio · atencion@coppel.com · nuestro directorio, verificado el 10 de diciembre de 2026». El problema está en la pantalla de aprobación, al abrir «Lo que descartamos».

Causa, leída en el código: cuando el Detective no confirma un canal por búsqueda, `comprobarCanal` y `canalDeRespaldo` (`src/orchestrator/respaldos.ts`) usan el canal del directorio y copian tal cual la lista de descartados que escribió el modelo. El modelo anota ahí la dirección del directorio (la vio y no la encontró escrita en una página) y la página fuente del directorio (no cargó).

Qué se espera: que la lista de descartados no incluya el correo ni la página fuente del canal que se termina usando. Con el respaldo del directorio, quitar de `descartados` las entradas cuyo valor sea `respaldo.correo` o cuyo dominio y ruta coincidan con `respaldo.fuenteUrl`. Para R-2, además, conviene que el texto no diga «verificado en» una página que el Detective acaba de fallar en abrir: por ejemplo «De nuestro directorio, verificado el 10 de diciembre de 2026», como ya dice el tablero.

## Observaciones que no son defectos de pantalla

- **El recordatorio en producción queda a 7 días** (`FOLLOWUP_SECONDS` no está definido). La pantalla de seguimiento solo se alcanzó con el enlace «¿Ya te respondieron?». Para mostrar en la demo que la página cambia sola hay que definir `FOLLOWUP_SECONDS=60` en Vercel, como pide [`ensayo.md`](ensayo.md).
- **No se probó** la copia a la persona ni el recordatorio por correo: el correo usado no está permitido en modo demostración. Tampoco se abrió el buzón de demostración para ver el correo recibido; el servicio lo registró como `hecho`.
- **Solo en desarrollo local, una vez, sin reproducir:** con servicios falsos y `next dev` recién iniciado, recargar la página mientras la ruta `procesar` se compilaba por primera vez dejó la corrida tomada sin ejecutarse, y a los 110 s la pantalla mostró «No pudimos terminar tu reclamo». Con las rutas ya compiladas la recarga funciona, y cortar la conexión de `procesar` a propósito no detiene la corrida. En producción la recarga funcionó.

## Capturas

En [`capturas-real/`](capturas-real/). Ninguna muestra el correo del buzón de demostración ni el enlace de un caso: en `08-enviado-con-mascara.png` van tapados con un rectángulo negro. Las del tablero son de página completa; la barra de pasos, que en el teléfono queda fija arriba, aparece ahí en medio de la imagen.

| Archivo | Pantalla |
|---|---|
| `01-inicio.png`, `02-inicio-lleno.png` | Inicio |
| `03-equipo-investigar-1.png`, `04-equipo-investigar-2.png` | Tablero, Derechos y Detective trabajando a la vez |
| `05-equipo-detalle-detective.png` | Tablero con el detalle de «Investigar» abierto y el Redactor trabajando |
| `06-aprobacion-1.png` a `-6.png` | Aprobación, por tramos de una pantalla de teléfono |
| `07-aprobacion-descartados.png` | «A dónde va» con «Lo que descartamos» abierto (R-1 y R-2) |
| `08-enviado-con-mascara.png` | Enviado |
| `09-seguimiento.png` | ¿Te respondió Coppel? |
| `10-profeco.png` | Reclamo ante Profeco |
