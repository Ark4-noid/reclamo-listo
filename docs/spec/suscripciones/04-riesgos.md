# 04 · Riesgos y planes B (núcleo)

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Ordenados por impacto. Siguen valiendo los de `../08-riesgos.md`.

## 1. Riesgos para lo que ya funciona

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| RS1 | **El módulo rompe el flujo de reclamos** | Agregado, claves, rutas, carpetas y pruebas propias; lista cerrada de archivos existentes, solo con adiciones; ningún componente de reclamos se edita; bandera | Retroceso de `03-plan-construccion.md`, sección 8 |
| RS2 | **Le quita horas a reclamos** antes de estar estable | No empieza hasta acreditar H2; puntos de abandono A0, A1 y A2; ventana de integración protegida | Abandonar en A1 |
| RS3 | **Consume el cupo de reclamos** (límites por IP y tope diario) o la cuota de correo | Límites propios con prefijo `sus:` y tope diario propio de 30 registros (máximo 60 correos y 60 llamadas a modelos al día); Redis separado en vistas previas si se puede | Bajar `SUBS_DAILY_LIMIT` |
| RS4 | **Apagar la bandera deja correos programados vivos** que llevan a una página en 404 | Índice de avisos y `npm run retirar-avisos`, que se ejecuta antes de apagar | Cancelarlos a mano en el panel de Resend |

## 2. Riesgos del flujo

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| RS5 | **El correo y la página se desfasan** (el correo llega y la página sigue «vigilando», o al revés) | Un solo `aviso.instante` para Resend, el servidor y la página; pruebas que comparan los tres | — |
| RS6 | **La página abierta nunca cambia** | Despertar siempre armado, calculado con la hora del servidor, más lectura al recuperar el foco | Recargar |
| RS7 | **El aviso se pierde tras una interrupción** | El aviso nace `pendiente` en el mismo cierre; `asegurarAviso` se repite desde `procesar` y desde cada lectura | Límite aceptado: si el servidor cae y nadie abre la página antes del instante, el correo no sale. La pantalla pide guardar el enlace |
| RS8 | **Reintento del aviso después del instante** con `scheduledAt` pasado | N3 lo comprueba en la prueba de humo | Queda `fallo` y la pantalla lo dice. No se cambia de clave: un aviso de menos antes que dos |
| RS9 | **Llega «Tú decides» después de decidir** | `decidir` cancela el aviso `pendiente` y el `hecho` futuro, bajo el mismo candado que `asegurarAviso` | — |
| RS10 | **La persona cambia de opción tras un «Cancelar» a medias** | La opción se congela antes del primer efecto; la contraria responde `DECISION_YA_TOMADA` | — |
| RS11 | **El Lector lee mal la fecha** (día y mes invertidos) | Reglas en el prompt; el código compara con `inicio + días`; «Lo que entendimos»; corrección de fecha en `COBRO_YA_PASO` y `COBRO_MUY_LEJOS` | «Empieza de nuevo» |
| RS12 | **Error de un día por la zona horaria** (servidor en UTC, navegador en Santiago, persona en México) | Toda comparación con `hoyEn('MX')`; límites del selector calculados con la hora del servidor; pruebas en la medianoche UTC | — |
| RS13 | **Los datos vencen antes del cobro** | Cobros a 30 días o menos y vencimiento absoluto de 45 días fijado al crear | — |
| RS14 | **El Detective no puede leer la página de ayuda** | Dominio fijo de producción; página estática; N2 la publica primero | Respaldo del directorio, dicho en pantalla |
| RS15 | **El Detective elige el enlace de pausa** | Regla en el prompt, verificación literal y prueba | Respaldo del directorio |
| RS16 | **Datos sensibles en la solicitud** (una tarjeta leída como «plan», el correo de otra cuenta) | Saneamiento de servicio y plan; validadores sobre el texto completo; el Lector no extrae correos; la solicitud solo dice a dónde responder | `SOLICITUD_NO_VALIDA`: no se envía nada |

## 3. Riesgos de confianza

| # | Riesgo | Mitigación |
|---|---|---|
| RS17 | **Que la persona crea que ya canceló** | Título «Solicitud enviada. Falta cancelar en tu cuenta.» y botón «Ir a cancelar» |
| RS18 | **Que se entienda que cubrimos servicios reales** | El directorio trae un servicio ficticio, rotulado en la tarjeta, en la pantalla y en la página de ayuda. La descripción no afirma cobertura |
| RS19 | **Que el nombre ficticio parezca una marca** | «Cine Demo», dominio `.example`, encabezado «no existe» en sus tres páginas, captura sin logotipos revisada a la vista |
| RS20 | **Que se lea como asesoría legal** | No hay artículos ni afirmaciones legales en esta entrega |
| RS21 | **Alguien sube datos de pago en la captura** | Aviso en el registro; la captura no se adjunta a ningún correo; vence a los 45 días |

## 4. Riesgos del video

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| RS22 | **El bloque opcional le quita evidencia al resultado principal** | El video principal queda intacto; el bloque solo se agrega si sobra tiempo, sin recortar nada | No se agrega |
| RS23 | **La narración promete una cancelación** | Texto en pantalla y narración: «Solicitud enviada; falta cancelar en tu cuenta» | — |
| RS24 | **El «un día antes» se ve falso** con el reloj real | Rótulo «Tiempo adelantado para demo: 60 segundos» en la aplicación y en el video | — |

## 5. Comprobación antes de encender la bandera en producción (A2)

- [ ] H2 de reclamos sigue acreditada: una corrida real completa después de la última fusión.
- [ ] Pruebas de Vitest y e2e de reclamos en verde, sin cambios en sus archivos, con la bandera encendida y apagada.
- [ ] Tres corridas reales seguidas del módulo terminan en `vigilando` con cobro el 19-12 e instante real el 18-12.
- [ ] Con `FOLLOWUP_SECONDS=60`: el correo de aviso llega y la página cambia sola, a la vez, sin recargar.
- [ ] El Detective muestra «Lo confirmamos en…» y descarta «Pausar membresía».
- [ ] «Cancelar» dos veces: un solo correo. Después, «Mantener» se rechaza.
- [ ] Tras decidir, no llega ningún aviso.
- [ ] Agotar los límites del módulo no bloquea un reclamo nuevo.
- [ ] `npm run retirar-avisos` probado en la vista previa.
- [ ] `npm run build` corrido una vez antes de la fusión a producción.
