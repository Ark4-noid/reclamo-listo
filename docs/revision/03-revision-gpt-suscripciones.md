> **Histórico:** describe la revisión de diseño del día 10-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). Los hallazgos y respuestas se conservan como evidencia de esa etapa, no como una lista de defectos vigentes.

Revisión crítica de «Cancela a tiempo» — PR #33

Revisé los ocho documentos de origin/spec-suscripciones, commit cfcebb2bd45d27e6026cb9e82b116567b4c7754a, contra origin/main c4cf0501fcf9aebc4be58076c65570f60a0eddb3 y su código de contratos, agentes, orquestación, servicios y rutas. Es una revisión de diseño: no ejecuté un módulo que todavía no existe ni modifiqué el repositorio. La separación Suscripcion/Caso es acertada y EventoCaso admite la secuencia propuesta si solo se usa caso.estado=procesando y caso.listo al cerrar; no hace falta ampliar EstadoCaso ni NormaId.

Hallazgos, en orden de prioridad

1. CRÍTICO — El reloj de la demo no gobierna la transición.
02-agentes-y-contratos.md:301 compara ahora con plan.avisoPara, pero :389 aplica FOLLOWUP_SECONDS solo a aviso.programadoPara. Con el caso del video, el correo puede llegar en 60 segundos y la página seguir vigilando hasta el 18 de diciembre. Además, 01-flujo-y-pantallas.md:71 no arma ningún despertar si inicialmente faltan más de diez minutos: una pestaña que permanece abierta puede no cambiar nunca sin recuperar foco.
Corrección: persistir un único instante efectivo de aviso al cerrar la corrida, con el ajuste de demo ya aplicado, y usarlo para GET, temporizador y correo; conservar aparte la fecha comercial real. Programar también el despertar cuando falta más de diez minutos. Probar sin recarga, sin cambio de foco y con el reloj del navegador desviado.

2. CRÍTICO — Se puede perder definitivamente el aviso tras una interrupción.
02:388 devuelve sin actuar cuando aviso ya existe, incluso si correo sigue pendiente. Si se cae después de guardar pendiente y antes de llamar a Resend, no habrá aviso; si se cae entre cerrarCorrida y programarAviso, la ruta ya_lista tampoco tiene recuperación especificada. Una lectura puede pasar a toca_decidir antes de programar el aviso inmediato, y entonces la condición estado=vigilando lo omite.
Corrección: definir recuperación de pendientes en una ruta que vuelva a ejecutarse, con candado y mensaje congelado antes del efecto; reintentar con la misma clave y el mismo contenido dentro de la ventana de 24 horas documentada por Resend (https://resend.com/docs/dashboard/emails/idempotency-keys). No descartar el aviso solo por existir o por haber llegado la hora. No hace falta introducir cron para el caso acotado, pero sí especificar la recuperación y sus límites.

3. IMPORTANTE — El aviso programado no se cancela y hay una carrera entre decisiones.
02:391 marca hecho al programar; :395-396 solo manda cancelar el aviso pendiente. El estado hecho aquí significa aceptado por Resend, no entregado: la persona puede tocar Mantener y recibir después «Tú decides». El código existente src/services/seguimiento.ts ya contempla hecho con fecha futura. También falta prohibir Mantener si un intento anterior de Cancelar quedó pendiente después de enviar: el candado secuencial no impide cambiar de decisión tras una caída.
Corrección: cancelar también hecho futuro con idProveedor, coordinar programación y decisión bajo exclusión mutua, congelar la opción desde el primer efecto y rechazar la contraria aun antes del estado final. Probar enviar → falla de persistencia → Mantener, y programarAviso concurrente con decidir.

4. IMPORTANTE — Copiar el repositorio no permite cumplir el vencimiento prometido.
02:376-382 exige ampliar caso, captura y eventos a cobro+14 días. El almacén actual solo ofrece get/set/del/lrange y cinco guiones cerrados; confirmar usa KEEPTTL y no extiende la captura. S3 solo tiene autorizadas carpetas nuevas. Además, Fecha acepta fechas futuras sin cota y diasPrueba llega a 366, mientras todo vence como máximo a los 60 días: una renovación anual podría desaparecer antes del aviso. Resend documenta un máximo de 30 días para programar, así que no es una incógnita que haya que dejar hasta la prueba de humo.
Corrección: acotar explícitamente este lanzamiento a cobros dentro de 30 días y definir la expiración absoluta; aportar un adaptador propio con cierre y TTL atómicos o autorizar expresamente la extensión del almacén y su simulación. No hacer un GET/SET adicional que pueda pisar escrituras concurrentes. Fuente: https://resend.com/docs/dashboard/emails/schedule-email

5. IMPORTANTE — La bandera no aísla el presupuesto de reclamos.
02:410 reutiliza crear/procesar/aprobar. src/services/limites.ts aplica 20/40/40 por IP/hora y también limite:dia:<fecha>, compartido por todas las IP. La mitigación RS3 «otra red» no evita agotar ese cupo; una Preview tampoco lo evita si usa el mismo Redis. Los prefijos sus: protegen los registros, pero no los límites ni las cuotas del proveedor de correo.
Corrección: instanciar límites del módulo con prefijo propio, usando la opción prefijo ya disponible, y mantener un presupuesto explícito para los proveedores compartidos; preferir Redis separado en Preview. Probar que agotar suscripciones no bloquea crear un reclamo. Apagar la bandera tampoco retira correos ya programados: añadir esa operación al plan de reversión.

6. IMPORTANTE — Las fechas borde no tienen una regla única.
00:90 exige decidir de inmediato si el cobro es mañana u hoy; 02:210 fija el aviso a las 09:00 del día previo; el cierre siempre va a vigilando. Si se registra mañana antes de las 09:00 no hay regla expresa que implemente la excepción. Falta fijar comparación de fechas y mínimos del selector en America/Mexico_City; el navegador puede estar en Santiago. Si la persona vuelve después del cobro, la UI contempla la fecha pasada, pero la solicitud congelada sigue diciendo próximo cobro y pide cancelación antes de esa fecha. Decidir ahora varios días antes tampoco admite el título fijo «Mañana».
Corrección: usar hoyEn(MX, ahora) y definir hoy/mañana → decisión inmediata, pasado al registrar → COBRO_YA_PASO; pasado al volver → texto válido para detener futuras renovaciones o derivación explícita. Formatear «El {fecha}» cuando no sea hoy ni mañana. Probar medianoche UTC/México, fecha manual, fin de mes y regreso tardío.

7. IMPORTANTE — Se pierde la identidad de la cuenta y algunos datos no están protegidos.
LecturaSuscripcion guarda correoCuenta (02:184), pero DatosSuscripcion lo elimina y bloqueDatos afirma que la suscripción está registrada con el correo de notificación. Es falso si la captura pertenece a otra dirección. Además, servicio/plan entran a bloques deterministas y los filtros de datos personales se limitan a asunto/parrafoSolicitud (:144): una extracción con números de tarjeta en plan evade esa defensa.
Corrección: distinguir correo de contacto y de cuenta, o escribir simplemente «Pueden responderme a…» sin afirmar titularidad de esa dirección; validar el texto completo y sanear servicio/plan antes de armar los bloques. Mantener el aviso de no introducir claves.

8. IMPORTANTE — La fuente legal es real, pero la paráfrasis IX amplía su alcance.
Abrí el decreto oficial 5775999 y el texto vigente de la Cámara de Diputados: sí existen las fracciones VIII/IX, sí aparece la cancelación sin penalización en VIII para renovación automática, y el encabezado cubre transacciones electrónicas. La fracción IX conserva «sin contravenir a las disposiciones contractuales», condición omitida en la tabla de 02, sección 6. No encontré apoyo en ese decreto para «por el mismo medio», y la spec correctamente lo excluye.
Corrección: incorporar el alcance contractual a la paráfrasis y a bloqueLey; o eliminar artículos desde el inicio para esta entrega. El aviso propio un día antes es una decisión de producto, no el cumplimiento del preaviso legal de cinco días a cargo del proveedor. Fuentes oficiales: https://sidof.segob.gob.mx/notas/docFuente/5775999 y https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPC.pdf

9. IMPORTANTE — Las doce horas no son una estimación defendible del alcance completo.
03 asigna 1,5 horas a contratos, invariantes, falsos, repositorio de memoria, fixture, bandera y contenedor. Después presupone motor/UI, cinco agentes y otro repositorio con concurrencia y correo listo para integrar a las 15:30: desde las 09:30 son seis horas por frente y solo quedan 2,5 de integración hasta HS2. El motor actual está tipado a Caso y a seguimiento; recordatorio calcula cinco días hábiles. Copiar y adaptar esto es trabajo real, no reutilización inmediata. Las correcciones de avisos y TTL anteriores agregan diseño que S0 no cerró.
Mi estimación de riesgo, no una medición: el conjunto puede caber con implementadores muy rápidos y sin incidentes, pero el plan no deja margen suficiente para prometerlo. Además, empieza a consumir al equipo antes del H2 de reclamos, contradiciendo la regla principal de opcionales solo después del flujo estable.
Corrección: aprobar un núcleo recortado antes de S0, comprobar H2 de reclamos con evidencia antes de desviar a sus responsables y reservar una ventana de integración protegida. No descubrir los recortes recién a las 18:00. Mantener un punto de abandono anterior si no existe recorrido integrado.

10. IMPORTANTE — El video compra amplitud sacrificando evidencia del resultado.
El bloque sí aporta prevención (originalidad) y una decisión simple (consumidor), pero no hay puntos adicionales automáticos por tener dos trámites. Reduce aprobación, correo/PDF y Profeco, que prueban el resultado obligatorio. La consulta a una ayuda escrita por nosotros demuestra herramientas contra una fixture pública; no prueba cobertura real de servicios ni una cancelación efectiva. La pantalla final pide todavía entrar a la cuenta: el resultado terminado es una solicitud preparada/enviada al buzón demo, no una suscripción cancelada. La spec lo aclara en UI, pero la narración debe conservar esa precisión.
Corrección: conservar el video principal completo y dejar el módulo en descripción/demo secundaria; si sobra tiempo, usar solo 6–9 segundos de decisión + resultado con «Solicitud enviada; falta cancelar en tu cuenta». Mostrar explícitamente «Tiempo adelantado para demo: 60 segundos»; el rótulo «Un día antes» sobre un reloj real del 12 y cobro del 19 no basta. La variante Deska dice 10 puntos, pero docs/spec/09 especifica 7 por panel y 3 por acciones que no se construyen: corregirlo.

11. MENOR — La demo es ficticia según el diseño, pero quedan dos verificaciones.
El nuevo caso ordena no usar logotipos ni empresas reales, usa dominio .example y rotula tanto la ayuda como la pantalla: cumple la intención; no hay una imagen final todavía que pueda auditar. No confirmé una coincidencia exacta de «Butaca Play» en la búsqueda, aunque existen productos audiovisuales llamados Butaca (https://play.google.com/store/apps/details?id=com.davedvd.butaca); eso no constituye una verificación registral. Por otra parte, en 01-flujo-y-pantallas se exige texto de una a tres palabras pero el CTA «Avísame antes del cobro» tiene cuatro: no afecta el flujo.
Corrección: revisar el fixture final y mantener todos los rótulos; usar un nombre claramente de demostración si se quiere evitar ambigüedad. Tratar el largo del CTA como excepción deliberada. No atribuir al módulo marcas reales por los resultados aproximados de búsqueda.

Veredicto: construir con cambios — únicamente el núcleo recortado y después de acreditar la estabilidad de reclamos.

Cambios priorizados y recorte recomendado

Prioridad 1: resolver reloj único, recuperación del aviso, exclusión entre decisiones, TTL/cota de fechas y aislamiento de límites; son condiciones de funcionamiento, no extras.
Prioridad 2: solo México, captura y fecha manual; quitar texto/Escucha con modelo, conversión con borrador y artículos legales. Redactor por plantilla y Revisor por validadores desde el comienzo.
Prioridad 3: conservar Lector real y Detective leyendo la ayuda ficticia con verificación y rótulo; reutilizar el tablero mediante adaptadores, sin generalizar el motor de reclamos ni cambiar sus contratos.
Prioridad 4: mantener correo de aviso y correo de solicitud en el núcleo. Si se quita el aviso y solo cambia una página abierta, ya no se sostiene «te avisamos antes del cobro» para quien cerró la pestaña: se debe renombrar la promesa o retirar el módulo.
Prioridad 5: proteger video, ensayo y revisión del panel. Si el núcleo reducido no está integrado con margen para tres corridas y regresión real de reclamos, dejarlo apagado y fuera del video; el retroceso debe contemplar dependencias de S0 y correos programados, no solo revertir S0.

## Key Learnings:

1. En esta spec el instante efectivo del aviso debe ser único para Redis, GET, navegador y Resend.
2. Un correo con efecto hecho puede estar programado y aún ser cancelable; pendiente no equivale a por salir.
3. La separación de agregados no aísla límites diarios ni cuotas de proveedores compartidos.

