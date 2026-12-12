# 08 · Riesgos y planes B

> **Histórico:** describe el plan del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

Ordenados por impacto en el video. Cada plan B ya está previsto en la spec. Los respaldos se validan igual que el camino principal y se identifican en pantalla.

## 1. Riesgos del flujo

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| R1 | **La transcripción falla** o el formato de audio no sirve (webm, mp4) | El relato escrito es la entrada principal; la voz se construye después y se prueba en la prueba de humo | Se graba el video con el relato escrito |
| R2 | **El Detective no confirma el canal** | Búsqueda acotada a dominios oficiales, lectura de la página y verificación literal | Directorio de respaldo (Coppel: `atencion@coppel.com`, con su fuente), identificado en pantalla. Sin respaldo: `no_encontrado` y la carta se entrega para llevarla. Nunca detiene el flujo |
| R3 | **El Detective inventa un correo** | El código exige que el dato aparezca literalmente en una página oficial leída; si no, se descarta y se muestra como descartado | En modo demostración el correo nunca va al canal encontrado |
| R4 | **El respaldo de Coppel no es correcto** | El paquete 1 abre la fuente y lo confirma antes de dejarlo en el directorio | Si no se confirma, se quita y Coppel queda como cualquier tienda sin respaldo |
| R5 | **El Lector lee mal el ticket** (fecha invertida, separador de miles) | Reglas de formato por país en el prompt; ticket de demo nítido; la persona ve «Lo que entendimos» antes de aprobar | «¿Algo está mal? Empieza de nuevo» |
| R6 | **Cita legal inventada o mal aplicada** | Solo ids de la base; el bloque de ley lo escribe el código; cada norma tiene sus escenarios permitidos; los validadores distinguen «92» de «92 TER» | Análisis por reglas |
| R7 | **Afirmar de más sobre plazos** (decir que la persona perdió sus derechos) | Escenario `revisar_garantia` en vez de «fuera de plazo»; texto fijo «no podemos determinarlo sin revisar tu garantía» | — |
| R8 | **La carta sale agresiva o con datos cambiados** | Datos de compra y citas son bloques deterministas; el modelo solo escribe falla y petición; validadores de código + Revisor | Carta de plantilla |
| R9 | **La plantilla reproduce insultos o instrucciones del relato** | La plantilla no copia `problemaDetalle` a ciegas: lo filtra y, si falla, usa texto fijo. Pasa por los mismos validadores | Si la plantilla no valida: `CARTA_NO_VALIDA` y **no se envía nada** |
| R10 | **La corrida se demora** | Un solo presupuesto de 100 s con objetivo de 80 s; topes por agente recortados por lo que queda; corrección solo si cabe; escalamiento sin modelo | Respaldo por agente. En el video se puede acelerar con el rótulo «×2» |
| R11 | **Una corrida tardía pisa el resultado** | Toda escritura lleva `runId`; el repositorio rechaza las obsoletas | — |
| R12 | **Dos corridas o dos envíos a la vez** (doble toque, dos pestañas, reintento) | Candados atómicos en Redis; registro durable del efecto antes de ejecutarlo; claves de idempotencia en Resend | El registro en Redis manda; pasadas 23 horas de un intento que no quedó confirmado, no se reintenta |
| R13 | **La función muere después de enviar y antes de guardar** | `correo: pendiente` guardado antes; el reintento usa la misma clave y el mismo destinatario | — |
| R14 | **Resend no envía** (remitente, cuota, adjuntos) | Se prueba en la prueba de humo del paquete 0, con PDF y foto, **el jueves** | Sin dominio verificado: `onboarding@resend.dev` hacia el correo exacto del dueño de la cuenta, que hace de buzón de demostración. Si Resend cae durante la grabación: **se entrega la toma de respaldo**. No se improvisa otro proveedor |
| R15 | **El cambio a «toca seguimiento» no se ve** | Lectura programada en la página a la hora del recordatorio, y al recuperar el foco | Recargar la página |
| R16 | **El recordatorio por correo no llega a tiempo en la grabación** | Se prueba con 60 s en la prueba de humo | El video muestra el cambio en la página; el correo se muestra aparte |
| R17 | **La búsqueda web no está activa** en la cuenta de Anthropic | Punto 3 de la prueba de humo | Directorio, mientras se activa |
| R18 | **Salida estructurada falla con el modelo elegido** | Puntos 1 y 2 de la prueba de humo | Cambiar `MODEL_MAIN` por variable de entorno |
| R19 | **El `model_id` de ElevenLabs no es el esperado** | Punto 7 de la prueba de humo | Relato escrito |

## 2. Riesgos de construcción

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| R20 | **El paquete 0 se atrasa** | Alcance acotado, un responsable, parte el jueves a las 18:30 | Publicar primero `src/contracts/` y `src/fakes/`; las rutas después |
| R21 | **Un proveedor falla y se descubre tarde** | Prueba de humo real antes de cerrar el paquete 0 | Plan B de cada fila de arriba, decidido el jueves |
| R22 | **Dos paquetes editan el mismo archivo** | Carpetas con dueño; raíz, `contracts`, `lib`, `fakes` y `scripts` son del integrador; el paquete 0 no crea `app/page.tsx` | El integrador resuelve |
| R23 | **La integración falla** | Integración real el viernes a las 12:00, no a las 17:00; mismos contratos y falsos desde el primer día | Cuatro horas (12:00 a 16:00) para corregir |
| R24 | **Se instala otra versión del AI SDK** | Versiones exactas y lockfile en el repositorio; solo el integrador toca `package.json` | — |
| R25 | **Alguien agrega funciones** | Lista «Fuera del MVP» | El integrador rechaza el pull request |
| R26 | **Secretos en el historial** | `.env*` ignorado desde el primer commit; revisión el sábado a las 12:00 | Rotar la clave y reescribir el historial antes de publicar |

## 3. Riesgos de la entrega

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| R27 | **La demo falla el sábado** | Toma de respaldo el viernes en la noche | Se entrega la toma de respaldo |
| R28 | **El video pasa de 2:00** | Guion de 1:50, un solo caso | Recortar el plano de Deska |
| R29 | **Abuso del enlace público** | Modo demostración; límites por IP para crear, procesar y aprobar; máximo 3 corridas por caso; tope diario | `MAINTENANCE=1`: la aplicación muestra «Estamos en mantenimiento». No se pasa a servicios falsos en silencio |
| R30 | **El panel de Deska no se aprueba a tiempo** | Enviar el viernes antes de las 20:00 | Mostrarlo cargado como carpeta local y decirlo |
| R31 | **«El código empieza en el evento»** | Repositorio creado el 10-12 después de las 16:00; antes del paquete 0 solo hay documentos | — |

## 4. Riesgos legales y de confianza

| # | Riesgo | Mitigación |
|---|---|---|
| R32 | **Que se lea como asesoría legal** | Aviso en la aprobación y en el PDF; la carta dice lo que dispone la ley y lo que se solicita; sin montos, sin atribuir negligencia ni incumplimiento |
| R33 | **Norma desactualizada** | Base verificada el 10-12-2026 con fuente y fecha; once normas |
| R34 | **Marcas reales en la demo** (Coppel) | Relato neutro; ticket sin logotipos; aviso «Caso de demostración»; ningún correo llega a la empresa (`PREGUNTAS.md`, P7) |
| R35 | **La foto del ticket conserva datos** que el Lector no extrae (últimos dígitos de tarjeta, nombre) | Se avisa en la pantalla de inicio; la foto y el caso vencen a los 14 días; el audio se borra al transcribir |
| R36 | **Quien tenga el enlace del caso lo ve** | Id de 21 caracteres; el resumen público para Deska no trae datos personales. Aceptado para el MVP |
| R37 | **Prometer un seguimiento que no hacemos** | Los textos dicen «te recordamos revisar»; no se leen respuestas entrantes |
| R38 | **Días hábiles sin feriados** | La fecha del recordatorio es orientativa. Los plazos legales de la base son en meses |
| R39 | **Instrucciones dentro del relato, el ticket o una página web** | Se tratan como datos; el texto de la persona no entra a la carta sin validadores; los agentes no tienen herramientas que envíen nada |

## 5. Lista de comprobación antes de grabar

- [ ] Tres corridas seguidas del caso de México sin fallas, en 80 s o menos.
- [ ] Llega **un** correo, con `reclamo.pdf` y la foto del ticket.
- [ ] Doble toque en «Aprobar y enviar»: sigue siendo un correo.
- [ ] El PDF abre bien en teléfono y computador, con tildes correctas.
- [ ] Con `FOLLOWUP_SECONDS=60`, la página cambia sola y llega el recordatorio.
- [ ] El texto para Concilianet se copia bien.
- [ ] El aviso «Caso de demostración» se ve en pantalla.
- [ ] Recargar a mitad de la corrida no rompe ni duplica nada.
- [ ] La toma de respaldo del viernes está guardada.
