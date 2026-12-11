# 04 · Riesgos y planes B

Ordenados por impacto. Siguen valiendo los de `../08-riesgos.md`.

## 1. Riesgos para lo que ya funciona

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| RS1 | **El módulo rompe el flujo de reclamos** a un día de la entrega | Agregado, claves, rutas, carpetas y pruebas propias; lista cerrada de archivos existentes que se tocan, solo con adiciones; bandera `SUSCRIPCIONES` | Apagar la bandera. Si el daño está en `contracts` o `lib`: revertir el pull request de S0 |
| RS2 | **Le quita horas al flujo de reclamos** (H2, pulido, ensayos, video) | Los paquetes S se detienen si H2 de reclamos falla a las 16:00; decisión única a las 18:00 | El módulo no entra. Se menciona como «siguiente trámite» en la descripción |
| RS3 | **Los contadores de límites se comparten** y un ensayo de suscripciones agota los de reclamos | Los límites por hora ya se subieron para los ensayos (PR #29) | Ensayar suscripciones en una vista previa, con otra red |

## 2. Riesgos del flujo

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| RS4 | **El Lector lee mal la fecha del cobro** (día y mes invertidos, o toma la fecha del correo como la del cobro) | Reglas de formato en el prompt; el código calcula `inicio + días` y lo compara con la fecha escrita: si difieren, anota la discrepancia; la persona ve «Lo que entendimos» | «¿Algo está mal? Empieza de nuevo» y la fecha manual |
| RS5 | **El aviso llega tarde o no llega** y a la persona le cobran | Cambio de estado en la página y correo programado; la pantalla de vigilando pide guardar el enlace; nunca se promete «evitamos el cobro» | Los textos dicen «te avisamos», no «cancelamos por ti» |
| RS6 | **El proveedor no programa correos tan lejos** (prueba de 30 días) | `VENTANA_PROGRAMADO_DIAS` confirmada en la prueba de humo; fuera de la ventana no se programa y la página lo dice | El caso de demo usa 7 días |
| RS7 | **El registro vence antes del cobro** | Vencimiento atado a la fecha del cobro (máximo 60 días) | — |
| RS8 | **El Detective no puede leer la página de ayuda** (el despliegue no se lee a sí mismo, o la página aún no está en producción) | Dominio fijo de producción; página estática; S2 la publica primero; se prueba a las 11:00 | Respaldo del directorio, dicho en pantalla |
| RS9 | **«Me cobraron igual» lleva a un reclamo débil**: reclamos trata los servicios como «fuera de alcance» y entrega una carta simple, sin artículos ni canal | Se dice aquí y en `PREGUNTAS.md`. No se toca la base legal de reclamos | Recorte 1: queda un enlace simple |
| RS10 | **El Detective elige el enlace de pausa** o una oferta de retención | Regla en el prompt, verificación literal y prueba con la página de demo | Respaldo del directorio |
| RS11 | **La solicitud pide algo que no corresponde** (reembolso antes del cobro, datos de pago) | Bloques por código, lista negra ampliada, plantilla | Solicitud estándar |
| RS12 | **Doble «Cancelar»** o dos pestañas | Mismo patrón del Mensajero: candado con token, efecto `pendiente` antes de enviar, clave de idempotencia | — |

## 3. Riesgos legales y de confianza

| # | Riesgo | Mitigación |
|---|---|---|
| RS13 | **Citar mal la reforma del artículo 76 Bis** | Solo dos fracciones, verificadas contra el decreto oficial; S1 coteja las paráfrasis antes de programar; no se afirma «por el mismo medio de contratación»; la solicitud funciona sin artículos |
| RS14 | **Que la persona crea que ya canceló** al tocar «Cancelar» | Título «Solicitud enviada. Falta un paso tuyo.» y botón «Ir a cancelar» |
| RS15 | **Que el jurado crea que Butaca Play es real, o que simulamos una empresa** | Marca ficticia sin logotipos; la página de ayuda dice «Página de demostración… no existe»; la pantalla marca el servicio como de demostración |
| RS16 | **El nombre ficticio coincide con una marca real** | `PREGUNTAS.md`, PS4: se busca antes de grabar; el nombre es una constante |
| RS17 | **La captura muestra datos de pago** (últimos dígitos de la tarjeta) | Aviso en el registro; el Lector no los extrae; la captura no se adjunta a ningún correo; vence con el registro |
| RS18 | **Alguien escribe su contraseña en el texto** | Aviso «No escribas contraseñas»; el texto de la persona no entra a la solicitud; el validador rechaza «contraseña» y «clave» |
| RS19 | **Que parezca que solo sirve para un servicio inventado** | Se dice: el directorio de la demo trae un servicio; para los demás se entregan pasos generales y la solicitud. No se afirma cobertura que no existe |

## 4. Riesgos del video

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| RS20 | **El bloque nuevo hace pasar el video de 2:00** | Bloque de 12 s con recortes ya asignados (`05-video.md`) | Se quita el bloque completo; el guion actual queda intacto |
| RS21 | **Diluye el mensaje**: dos trámites en 1:50 | Una sola frase de narración y una sola pantalla protagonista (la decisión) | Ídem |
| RS22 | **El cambio a «Tú decides» no ocurre en cámara** | El registro se crea antes de grabar con `FOLLOWUP_SECONDS=60`; lectura programada en la página | Recargar; toma de respaldo |

## 5. Comprobación antes de encender la bandera en producción

- [ ] Pruebas de Vitest de reclamos: mismas 392 en verde, sin cambios en sus archivos.
- [ ] e2e de reclamos en verde con la bandera encendida y apagada.
- [ ] Una corrida real de reclamos después de la fusión: llega a `listo_para_aprobar` y envía un correo.
- [ ] Tres corridas reales de suscripciones seguidas terminan en `vigilando` con cobro el 19-12 y aviso el 18-12.
- [ ] El Detective muestra «Lo confirmamos en…» y descarta «Pausar membresía».
- [ ] Con `FOLLOWUP_SECONDS=60`, la página cambia sola y llega el aviso.
- [ ] «Cancelar» dos veces: un solo correo en el buzón.
- [ ] `npm run build` corrido una vez antes de la fusión a producción.
