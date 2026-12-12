# 05 · El módulo en el video

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

**El video principal queda intacto.** El guion de `../01-guion-demo.md` no pierde ni un plano: aprobación, correo con PDF, recordatorio, Profeco y el panel de Deska se conservan completos. Son la evidencia del resultado obligatorio.

El módulo entra de dos formas:

1. **Siempre que cumpla A2**: una frase en la descripción y el enlace de prueba. «También avisa un día antes de que termine una prueba gratis y deja lista la solicitud de cancelación.»
2. **Solo si sobra tiempo**: un bloque de **6 a 9 segundos**, agregado sin recortar nada.

## 1. El bloque opcional

El guion dura 1:50 y el máximo es 2:00. El bloque se inserta antes del cierre (después de 1:46) y deja el total en 1:59 como mucho. Si el montaje final del video principal ya pasa de 1:51, **el bloque no entra**.

Tener dos trámites no da puntos por sí solo. El bloque se justifica únicamente por lo que muestra: prevención (originalidad) y una decisión de dos botones (consumidor).

| Tiempo | Imagen | Narración |
|---|---|---|
| 0–4 s | La pantalla de decisión: **«El 19 de diciembre Cine Demo te cobra $149.00»** (el título usa la fecha real: con el tiempo adelantado no dice «mañana»), botones **✕ Cancelar** y **✓ Mantener**. Rótulo visible: **«Tiempo adelantado para demo: 60 segundos»**. Toque en **Cancelar** | «También te avisa antes de que te cobren una prueba gratis…» |
| 4–8 s | **«Solicitud enviada. Falta cancelar en tu cuenta.»**, botón **«Ir a cancelar»** y los tres pasos. Rótulo: **«Servicio de demostración»** | «…y deja lista la solicitud. Tú terminas la cancelación en tu cuenta.» |

Reglas:

- Se muestran solo la decisión y el resultado. El registro y el tablero no entran: se graban antes y quedan para la demo en vivo.
- La narración nunca dice «cancela por ti» ni «suscripción cancelada». El resultado es una solicitud enviada al buzón de demostración y los pasos para terminar.
- Los dos rótulos («Tiempo adelantado para demo» y «Servicio de demostración») los pinta la aplicación; no se agregan en edición.
- No se presenta la página de ayuda como un sitio real: es una página pública escrita por nosotros para que el Detective use sus herramientas.
- Si el día de la grabación falla cualquier paso, el bloque no entra. No se improvisa.

## 2. Caso de demo

| Dato | Valor |
|---|---|
| Persona | Mariana Torres, el mismo correo del caso de reclamos |
| Servicio | **Cine Demo** (ficticio, sin logotipos) |
| Plan | Estándar |
| Prueba gratis | 7 días, desde el 12 de diciembre de 2026 |
| Primer cobro | 19 de diciembre de 2026, $149.00 MXN al mes |
| Lector | Servicio, plan, monto, inicio y 7 días de prueba; cobro leído: 19-12-2026 |
| Aviso | Real: 18-12-2026 a las 09:00 de México. En la grabación: 60 segundos, con su rótulo |
| Detective | Enlace «Cancelar membresía» y 3 pasos confirmados en la página de ayuda; descarta «Pausar membresía» |

**Captura** (`demo/suscripcion/bienvenida-cine-demo.png`): un correo en formato de teléfono, texto simple, sin logotipos.

```
De: Cine Demo <hola@cinedemo.example>
Asunto: ¡Bienvenida a tu prueba gratis!

Hola, Mariana:
Tu prueba gratis de 7 días empezó hoy, 12/12/2026.
Plan: Estándar
Al terminar la prueba cobraremos $149.00 MXN al mes
a tu método de pago, a partir del 19/12/2026.
Puedes cancelar cuando quieras desde tu cuenta.
```

El registro se crea antes de grabar, con `FOLLOWUP_SECONDS=60`.

## 3. Corrección sobre el panel de Deska

La versión anterior de este documento decía que el panel de Deska vale 10 puntos. No es así: según `../09-panel-deska.md`, son **7 puntos por el panel** y **3 más por las acciones** que otros agentes usan, que no se construyen. El MVP apunta a los 7. El plano de Deska del video principal no se toca.
