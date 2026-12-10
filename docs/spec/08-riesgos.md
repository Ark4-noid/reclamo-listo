# 08 · Riesgos y planes B

Ordenados por impacto en el video. Cada plan B ya está previsto en la spec: no hay que diseñarlo cuando ocurra.

## 1. Riesgos del flujo

| # | Riesgo | Señal | Mitigación | Plan B |
|---|---|---|---|---|
| R1 | **La transcripción falla** o entiende mal (ruido, acento, formato de audio de Safari) | `TRANSCRIPCION_FALLO`, `RELATO_VACIO`, o un relato sin sentido | Tope de 90 s; se prueban `webm` y `mp4` el viernes en la mañana; nota de voz de la demo grabada en un lugar silencioso | El relato escrito está siempre disponible en la misma pantalla. En el video, si la voz falla, se muestra la nota escrita |
| R2 | **El Detective no encuentra el canal** o encuentra uno que no se puede verificar | `verificado: false` | Búsqueda con cuatro usos, lectura de la página y verificación literal del dato | (1) Directorio de respaldo con las tiendas de la demo y su fuente. (2) `no_encontrado`: la carta se entrega igual, para llevarla o pegarla en el formulario. El flujo nunca se detiene por esto |
| R3 | **El Detective inventa un correo** | — | El código exige que el correo aparezca literalmente en una página leída. Si no, se descarta | En modo demostración el correo nunca va al canal encontrado |
| R4 | **El Lector lee mal la boleta** (fecha con día y mes invertidos, monto con separador equivocado) | Datos raros en la pantalla de aprobación | Reglas de formato por país en el prompt; boletas de demo nítidas; la persona ve «Lo que entendimos» antes de aprobar | «¿Algo está mal? Empieza de nuevo». En la demo se ensaya tres veces con la misma foto |
| R5 | **Cita legal inventada o mal aplicada** | — | El agente solo puede elegir ids de la base; el texto de la norma lo pone el código; los validadores rechazan cualquier artículo fuera de la lista | Análisis determinista por reglas y carta de plantilla |
| R6 | **La carta sale agresiva o con datos cambiados** | El Revisor o los validadores la rechazan | Una devolución al Redactor | Carta de plantilla, que siempre pasa |
| R7 | **La corrida se demora más de 90 s** | Tope de 120 s | Dos parejas de agentes en paralelo; modelo rápido donde alcanza; topes por agente | En el video se acelera con el rótulo «×2». Si un agente agota su tiempo, se usa su respaldo |
| R8 | **Resend no envía** (dominio sin verificar, cuota, adjunto) | `CORREO_FALLO` | Dominio verificado el jueves; prueba de envío con adjuntos el viernes a las 13:00 | Remitente `onboarding@resend.dev` hacia el correo del dueño de la cuenta, usado como buzón de demostración. Si Resend cae: SMTP de Gmail con contraseña de aplicación (una implementación alternativa de `ServicioCorreo`) |
| R9 | **El aviso programado no llega a tiempo en la grabación** | Pasa el minuto y no llega | Prueba el viernes con `FOLLOWUP_SECONDS=60` | La página cambia sola a «toca seguimiento» por la transición perezosa: el video muestra eso y el correo se muestra aparte |
| R10 | **Se corta el flujo de eventos** (red, proxy) | La página deja de recibir eventos | Cada evento queda guardado; `after()` deja terminar la corrida | Sondeo cada 2 s. Se prueba recargando la página a mitad de la corrida |
| R11 | **La búsqueda web del proveedor no está activa** en la cuenta de Anthropic | Error en la prueba de humo del paquete 1 | Se comprueba el jueves en la noche | Directorio de respaldo mientras se activa. Alternativa: una herramienta de búsqueda propia con otra API (cambia solo `detective.ts`) |
| R12 | **Salida estructurada falla con el modelo elegido** | Error en la prueba de humo | Se comprueba primero | Cambiar `MODEL_MAIN` por variable de entorno; pedir JSON en texto y validar con Zod |

## 2. Riesgos de construcción

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| R13 | **El paquete 0 se atrasa** y bloquea a todos | Alcance mínimo y un solo responsable; empieza el jueves en la noche | Publicar primero solo `src/contracts/` y `src/fakes/` para que los paquetes 1 y 2 partan; las rutas llegan después |
| R14 | **Dos paquetes editan el mismo archivo** | Carpetas con dueño; nadie toca `package.json` ni `contracts` | El integrador resuelve; gana el dueño de la carpeta |
| R15 | **La integración del viernes a las 17:00 falla** | Todos trabajan contra los mismos contratos y falsos desde el primer día | Tres horas reservadas (17:00 a 20:00) solo para integrar |
| R16 | **Se instala el AI SDK v7 por error** (`ai@latest`) | El paquete 0 fija `ai@^5`; nadie más instala | Revisar `package.json` en cada pull request |
| R17 | **Alguien agrega funciones** | Lista «Fuera del MVP» y regla 7 del plan | El integrador rechaza el pull request |
| R18 | **Secretos en el historial** al hacer público el repositorio | `.env.local` ignorado desde el primer commit; revisión el sábado a las 12:00 | Si aparece uno: rotar la clave de inmediato y reescribir el historial antes de publicar |

## 3. Riesgos de la entrega

| # | Riesgo | Mitigación | Plan B |
|---|---|---|---|
| R19 | **La demo falla el sábado** (caída de un proveedor, cuota) | Toma de respaldo el viernes en la noche | Se entrega la toma de respaldo |
| R20 | **El video pasa de 2:00** | Guion con tiempos; narración de unas 250 palabras | Se recorta el caso de Chile |
| R21 | **Abuso del enlace público** (gasto de claves, envíos) | Modo demostración, lista de destinatarios, 5 casos por hora por IP, tope diario | Bajar `DAILY_CASE_LIMIT` o activar `USE_FAKES=1` en producción después de grabar |
| R22 | **El panel de Deska no se aprueba a tiempo** | Enviar el viernes antes de las 22:00 | Mostrar en el video el panel cargado como carpeta local; el puntaje extra es opcional |
| R23 | **«El código empieza en el evento»** | El repositorio se creó el 10-12 después de las 16:00; solo hay documentos antes del paquete 0 | — |

## 4. Riesgos legales y de confianza

| # | Riesgo | Mitigación |
|---|---|---|
| R24 | **Que se lea como asesoría legal** | Aviso en la aprobación y en el PDF; la carta dice lo que dispone la ley y lo que se solicita, sin afirmar incumplimientos ni resultados; sin montos de indemnización |
| R25 | **Norma desactualizada** | Base verificada el 10-12-2026 con fuente y fecha en cada entrada; solo doce normas |
| R26 | **Usar marcas reales en la demo** (Coppel, Falabella) | Relato neutro, sin acusaciones; ticket sin logotipos; aviso «Caso de demostración» en pantalla; ningún correo llega a la empresa. Pregunta abierta P7 en `PREGUNTAS.md` |
| R27 | **Datos personales** | Solo nombre y correo; no se guardan audio ni identificadores; el Lector no copia números de tarjeta ni RUT/RFC; los casos vencen a los 30 días |
| R28 | **Quien tenga el enlace del caso lo ve** | Id de 21 caracteres imposible de adivinar; el resumen público para Deska no trae datos personales. Aceptado para el MVP |
| R29 | **Plazos en días hábiles sin feriados** | La fecha de seguimiento es una estimación y así se presenta («te avisaremos el…»). Los plazos legales de la base son en meses o días corridos y no dependen de feriados |
| R30 | **Texto de la boleta o de una página web con instrucciones para el modelo** | Los prompts tratan ese contenido como datos; los agentes no tienen herramientas que envíen nada; el envío exige la aprobación de la persona |

## 5. Lista de comprobación antes de grabar

- [ ] Tres corridas seguidas del caso de México sin fallas, en menos de 90 s.
- [ ] El correo llega con `reclamo.pdf` y la foto del ticket.
- [ ] El PDF abre bien en el teléfono y en el computador.
- [ ] El aviso de seguimiento llega con `FOLLOWUP_SECONDS=60`.
- [ ] El texto para Concilianet se copia bien.
- [ ] El aviso «Caso de demostración» se ve en pantalla.
- [ ] Recargar a mitad de la corrida no rompe nada.
- [ ] La toma de respaldo del viernes está guardada.
