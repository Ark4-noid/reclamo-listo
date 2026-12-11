# 05 · Propuesta para el video

Un bloque de **12 segundos** dentro del guion de 1:50 (`../01-guion-demo.md`). El total no cambia. Entra solo si el hito HS2 se cumple; si no, el guion actual queda como está.

## 1. Qué se recorta

| Plano actual | Hoy | Queda | Se gana | Qué se pierde |
|---|---|---|---|---|
| 1:42–1:46 · Panel de Deska o tablero en verde | 4 s | 0 s | 4 s | El plano de cierre (ver la variante con Deska) |
| 1:35–1:42 · Texto para Concilianet | 7 s | 4 s | 3 s | Se ve copiar el texto; no se muestra «Ir a Concilianet» |
| 0:56–1:08 · Pantalla de aprobación | 12 s | 9 s | 3 s | Un recorrido más rápido por los bloques |
| 1:20–1:28 · Correo abierto y PDF | 8 s | 6 s | 2 s | El PDF se ve un instante menos |
| **Total** | | | **12 s** | |

No se toca: la apertura, la corrida de agentes (0:20–0:56), el toque de «Aprobar y enviar» ni el recordatorio.

**Variante si existe el panel de Deska** (vale 10 puntos y debe verse): el plano de Deska se conserva en 3 s y el bloque de suscripciones baja a 9 s, sin el plano del tablero.

## 2. Caso de demo

| Dato | Valor |
|---|---|
| Persona | Mariana Torres, el mismo correo del caso de reclamos |
| Servicio | **Butaca Play** (streaming, marca ficticia, sin logotipos) |
| Plan | Estándar |
| Prueba gratis | 7 días, desde el 12 de diciembre de 2026 |
| Primer cobro | 19 de diciembre de 2026, $149.00 MXN al mes |
| Resultado esperado del Lector | Servicio, plan, monto, inicio y 7 días de prueba; fecha del cobro calculada o leída: 19-12-2026 |
| Resultado esperado de Derechos | Aviso el 18-12-2026. En la grabación: 60 segundos |
| Resultado esperado del Detective | Enlace «Cancelar membresía», 3 pasos confirmados en la página de ayuda; descarta «Pausar membresía» |

**Captura** (`demo/suscripcion/bienvenida-butaca-play.png`): un correo en formato de teléfono, texto simple, sin logotipos.

```
De: Butaca Play <hola@butacaplay.example>
Asunto: ¡Bienvenida a tu prueba gratis!

Hola, Mariana:
Tu prueba gratis de 7 días empezó hoy, 12/12/2026.
Plan: Estándar
Al terminar la prueba cobraremos $149.00 MXN al mes
a tu método de pago, a partir del 19/12/2026.
Puedes cancelar cuando quieras desde tu cuenta.
```

El registro se crea **antes de grabar** el bloque, con `FOLLOWUP_SECONDS=60`, para que el cambio a «Tú decides» ocurra en cámara.

## 3. Guion del bloque (1:34–1:46)

| Tiempo | Imagen | Narración |
|---|---|---|
| 1:34–1:37 | Inicio: toque en **«¿Prueba gratis?»**. Sube la captura del correo de Butaca Play. Toque en **«Avísame antes del cobro»** | «Y no solo reclamos: registra tu prueba gratis…» |
| 1:37–1:40 | Tablero acelerado (rótulo «×2»): Lector «Cobro: $149.00 · 19 dic»; Detective «Abriendo la página de ayuda de Butaca Play», descarta «Pausar membresía»; «Te aviso el 18 de diciembre» | «…y, un día antes del cobro…» |
| 1:40–1:44 | Rótulo «Un día antes del cobro». La página cambia sola: **«Mañana Butaca Play te cobra $149.00»**, con los botones **✕ Cancelar** y **✓ Mantener**. Dedo sobre **Cancelar**. Toque | «…el equipo te avisa con la cancelación lista. Tú decides.» |
| 1:44–1:46 | **«Solicitud enviada»**, botón **«Ir a cancelar»** y los tres pasos | (sin narración; sigue el cierre) |

El cierre (1:46–1:50) no cambia. Narración del bloque: 24 palabras, al mismo ritmo del resto del guion (unas dos palabras por segundo). El tablero se explica solo con la imagen.

Aviso en pantalla durante el bloque: **«Servicio de demostración. Butaca Play no existe.»**

## 4. Cómo queda la tabla de puntos

| Puntos | Qué suma el bloque |
|---|---|
| 30 · punta a punta | Un segundo resultado terminado: del correo de bienvenida a la solicitud enviada |
| 25 · agentes | El Detective confirma un dato en la página que abrió y descarta un candidato con motivo: es el momento que con Coppel no se logra |
| 15 · originalidad | El agente actúa **antes** del problema, no después |
| 20 · consumidor | Una pantalla con dos botones |

## 5. Reglas de grabación

- Se graba aparte y se monta en 1:34. La toma de respaldo del viernes incluye una versión con el bloque y otra sin él.
- Si el día de la grabación falla cualquier paso del bloque, **se entrega la versión sin el bloque**. No se improvisa.
- En la descripción de la entrega se agrega una frase: «También avisa un día antes de que termine una prueba gratis y deja lista la cancelación.» Solo si el bloque entra.
