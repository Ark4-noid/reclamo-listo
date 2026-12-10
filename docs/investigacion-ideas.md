# Deskathon 2026 — investigación de ideas (10-12-2026)

Tema: «Agentes para todos». Rúbrica: punta a punta 30 · agentes actúan 25 · consumidor 20 · originalidad 15 · video 10 · +10 panel Deska.
Contexto: 200 equipos, la mayoría de México; jurado mexicano; código desde cero; 2 integrantes; entrega sáb 15:00 Santiago.

## 1. Qué evitar (mercado saturado en dic-2026)

| Categoría | Quién ya lo hace |
|---|---|
| Viajes | Mindtrip, Layla (comprada por Expedia, jul-2026), modo agente de ChatGPT |
| Video y clips | OpusClip, CapCut, Captions |
| Compras | ChatGPT (Instant Checkout fracasó: 8 % lo usó) |
| Tiendas y sitios | Shopify Canvas (oct-2026), Wix Harmony, Lovable, Framer |
| Email y agenda | Gemini, Superhuman, Fyxer, Reclaim |
| Finanzas y suscripciones | Rocket Money «Rowan» |
| Logística familiar | Ollie, Ohai, Fambot, Carly |

Además, los ejemplos que puso la organización (editor de video, viaje, tienda, post) van a repetirse en muchos de los 200 equipos.

## 2. Dónde fallan los agentes actuales (la mejora posible)

- Inventan o entregan datos viejos (1 de cada 6 viajeros recibió un lugar inexistente).
- No terminan: los navegadores agénticos se caen en tareas de varios pasos; el usuario hace «el 90 % del trabajo» (reseña de Pine AI).
- Actúan sin permiso: en pruebas con trámites de SNAP aceptaron términos legales por el usuario.
- Tono dañino: un reclamo escrito por IA acusó de fraude a la empresa y perjudicó al cliente.
- La gente quiere delegar sin perder el control.

→ Ángulo diferenciador para cualquier idea: **el agente hace todo, verifica sus datos y pide UNA aprobación antes de lo irreversible**.

## 3. Océanos azules encontrados (con evidencia)

| Dolor | Evidencia | Qué existe |
|---|---|---|
| Reclamos de consumo | SERNAC ~655 mil reclamos en 2025; Profeco 89.618 quejas en 2024, procesos de hasta 5 años | Formularios estatales. Pine AI y similares solo en EE. UU. No encontramos nada en español |
| Garantía legal que la gente no conoce | ~25 mil reclamos/año por garantía en Chile | Solo campañas informativas |
| Beneficios sin cobrar | Junaeb: ~$800 millones sin cobrar | Buscadores por RUT dispersos |
| Facturar en México (RESICO/CFDI) | Facturar todo es obligatorio; rechazos frecuentes | Facturama, Alegra: formularios para contadores |
| Microempresas sin vender al Estado (Chile) | 55.470 inscritas en Compra Ágil sin actividad | Revisar el portal a mano |
| Cotizar reparaciones del hogar | Ningún agente del lado del dueño de casa | Todo es software para contratistas |
| Cuidado de familiar | 4 de 10 cuidadores dedican 11+ h/semana a coordinar | Agendas, no agentes |

Fuentes completas en el informe de los agentes (resumen en la sección 6).

## 4. Las 5 finalistas, puntuadas contra la rúbrica

Escala 1–5 por criterio, ponderado a 100. «Factible» = probabilidad de demo completa en 44 h con 2 personas.

| Idea | Punta a punta (30) | Agentes (25) | Consumidor (20) | Original (15) | Video (10) | Total | Factible | Jurado MX |
|---|---|---|---|---|---|---|---|---|
| **A. Reclamo Listo** | 5 | 5 | 5 | 5 | 4 | **98** | Alta | Sí (Profeco + SERNAC) |
| B. Te cotizo al maestro (agente que llama por teléfono) | 5 | 5 | 4 | 5 | 5 | **96** | Media (llamadas de voz) | Sí |
| C. Factura por audio (CFDI) | 5 | 4 | 4 | 4 | 3 | **83** | Media (no dominamos SAT) | Muy alto |
| D. Vende esto por mí | 3 | 4 | 5 | 3 | 5 | **76** | Media (Marketplace sin API) | Sí |
| E. Cuidador de remedios | 3 | 3 | 5 | 4 | 4 | **74** | Alta | Sí, pero riesgo médico |

### A. Reclamo Listo — recomendada

**Promesa:** «Cuéntale tu problema con una compra. Te devolvemos el reclamo enviado y con seguimiento.»

Flujo de la demo (90 segundos):
1. La persona manda una **nota de voz** («compré una tele, a las 3 semanas no prende y la tienda no me la cambia») y la **foto de la boleta**.
2. Agentes en paralelo, visibles en pantalla:
   - **Lector**: saca de la boleta la tienda, fecha, producto, monto (visión).
   - **Abogado de bolsillo**: identifica el derecho aplicable (Chile: garantía legal 6 meses, Ley 19.496; México: LFPC/Profeco) y el plazo. Cita el artículo.
   - **Detective**: busca en la web el canal formal de reclamos de esa empresa (correo, formulario).
   - **Redactor + revisor de tono**: carta firme, sin acusaciones, con lo que se pide.
3. **Una aprobación**: la persona ve la carta y aprieta «Enviar».
4. El agente **envía el correo** a la empresa, guarda el PDF y **programa el seguimiento** (a los 5 días hábiles).
5. Si no hay respuesta, deja listo el **reclamo para SERNAC / Concilianet** con todo el expediente.

Por qué gana:
- Converge en las dos investigaciones como la mejor oportunidad: volumen enorme, sin competidor en español.
- Funciona en México y Chile → le habla directo al jurado.
- El resultado es tangible y verificable: correo enviado + PDF + expediente.
- El «pide una aprobación» responde a la falla más documentada de los agentes actuales.

Riesgos y mitigación:
- No es asesoría legal → texto claro «carta de reclamo, no reemplaza a un abogado»; cita el artículo de ley, no opina.
- El correo a la empresa en la demo → se manda a un buzón propio que simula la tienda (y se dice en el video).
- Datos personales → no guardar RUT/ClaveÚnica; el reclamo ante SERNAC lo envía la persona.

Panel Deska (+10): panel «Mis reclamos» con el estado de cada caso, y acciones MCP `crear_reclamo` y `ver_estado` para que otros agentes la usen. Es una carpeta web que llama a nuestro backend: ~3–4 horas.

### B. Te cotizo al maestro — alternativa con más «wow»

La persona manda la foto de una fuga y su comuna. Un agente diagnostica, otro busca maestros cercanos, y un **agente de voz llama por teléfono** a 3 de ellos (en la demo, a nuestros teléfonos) y devuelve una tabla comparativa con precio, fecha y confianza. Océano azul total (todo lo que existe es para contratistas) y el video sería muy potente. Riesgo: la llamada de voz saliente (ElevenLabs/Twilio) es la parte que más puede fallar en 44 h.

### C–E

- **C. Factura por audio:** la más «mexicana», pero exige dominar RFC/CFDI/RESICO, que no conocemos; riesgo de error fiscal frente a jurado que sí sabe.
- **D. Vende esto por mí:** visual y útil, pero sin API de Marketplace no se puede mostrar la venta cerrada de verdad.
- **E. Cuidador de remedios:** emotivo, pero cualquier error suena a consejo médico.

## 4b. Segunda ronda (pedido de Daniel: 2 ideas más al nivel de Reclamo Listo)

Se evaluaron 8 candidatas más. Misma escala ponderada a 100.

| Idea | Punta a punta | Agentes | Consumidor | Original | Video | Total /100 | Factible 40 h | Veredicto |
|---|---|---|---|---|---|---|---|---|
| Te cotizo al maestro | 5 | 5 | 5 | 4 | 5 | **97** | Media | Al nivel. Falta cifra de dolor |
| Cuando alguien se va (trámites tras un fallecimiento) | 4 | 4 | 5 | 5 | 4 | **87** | Media | Muy azul; tono delicado en el video |
| La carta que no entiendo | 4 | 3 | 5 | 3 | 5 | **78** | Alta | La más fácil; se parece a Reclamo Listo |
| Fotomultas | 3 | 2 | 4 | 3 | 3 | 59 | — | Descartada: riesgo legal (caso DoNotPay) |
| Menú para fondas | 3 | 2 | 3 | 2 | 4 | 55 | — | Descartada: API de Google pide aprobación de días |
| Siniestro de auto | 2 | 2 | 4 | 3 | 4 | 55 | — | Descartada: depende de la aseguradora |
| Ahorro en el súper | 3 | 2 | 5 | 1 | 3 | 57 | — | Descartada: QQP, Superprice, Checaprecios |
| Postúlate por mí | 3 | 2 | 4 | 2 | 3 | 54 | — | Descartada: Apli, Hunty, Orbio |

### Te cotizo al maestro
- Foto de la fuga + «vivo en Coyoacán» → diagnóstico con visión → Google Places busca 3–5 maestros → agente de voz (ElevenLabs Agents + Twilio) llama en paralelo, se presenta como IA y pregunta precio, hora y garantía → tabla comparativa → la persona aprueba y se confirma por SMS.
- Competencia: Cronoshare, Habitissimo, IPIFIX, Mr.Help son marketplaces donde el maestro se inscribe; nadie llama por ti. Google «Ask for Me» solo en EE. UU.
- Riesgos: llamar a negocios reales (en la demo, teléfonos de amigos y lista blanca); requisitos de Twilio para números MX/CL (verificar primero); latencia (llamada grabada de respaldo).

### Cuando alguien se va
- Datos: 792.187 defunciones en México en 2025 (INEGI). Empathy (EE. UU.) levantó US$72M; nada en español.
- Flujo: nota de voz («murió mi papá, tenía cuenta en BBVA y seguro de vida») + foto del acta → agentes arman el plan de trámites, redactan y envían las cartas (BBVA México recibe documentos por correo), buscan seguros de vida en SIAB-Vida de CONDUSEF y agendan plazos.
- Riesgo: el tono del video; tema sensible para un jurado de hackathon.

### La carta que no entiendo
- Datos: 50,6 % de los adultos mexicanos con baja comprensión lectora (OCDE); 19,4 millones de acciones de cobro del SAT en 5 meses de 2026; quejas por cobranza en CONDUSEF de 23.435 a 28.401.
- Flujo: foto de la carta → extrae remitente, monto, plazo → detecta si es posible fraude → un agente de voz llama a la persona y se la explica en 30 s → redacta la respuesta, la envía con un «sí» y agenda el plazo.
- Competencia: xPlainly, BriefAI, Explicame (EE. UU.); solo explican, ninguna actúa.
- Riesgo: se superpone con Reclamo Listo; respuestas al SAT exigen e.firma.

## 5. Decisión pendiente de Daniel

- Recomendación: **A (Reclamo Listo)**, con la opción de sumar de B la llamada de voz como escalamiento si sobra tiempo el sábado.
- Falta confirmar con David qué parte toma cada uno.

## 6. Fuentes principales

- SERNAC reclamos 2025: https://www.sernac.cl/portal/604/w3-article-89072.html
- Profeco quejas 2024: https://www.elimparcial.com/mexico/2025/02/06/78-de-las-quejas-del-2024-fueron-conciliadas-pero-walmart-coppel-y-mercado-libre-lideran-la-lista-de-reclamos-ante-la-profeco
- Profeco rezago 2026: https://www.elimparcial.com/mexico/2026/04/07/mas-de-7-mil-quejas-siguen-sin-resolverse-en-profeco-y-afectan-a-usuarios-de-cfe-walmart-y-aerolineas-mientras-los-procesos-pueden-tardar-hasta-5-anos-sin-garantia-de-conciliacion/
- Garantía legal SERNAC: https://www.sernac.cl/portal/604/w3-article-5524.html
- Reclamo con IA que salió mal: https://thepointsguy.com/news/ai-complaint-letter-fails/
- Agentes y trámites (Propel): https://www.propel.app/insights/how-should-ai-agents-help-people-manage-benefits/
- Consumer Reports sobre agentes: https://innovation.consumerreports.org/what-happens-when-an-ai-agent-works-for-you/
- Pine AI (reseñas): https://uk.trustpilot.com/review/www.19pine.ai
- Compra Ágil microempresas: https://www.chilecompra.cl/wp-content/uploads/2026/10/Cifras_EMT_semestre1_2026.pdf
- Contratistas (todo del lado del proveedor): https://www.servicetitan.com/blog/ai-virtual-agent-contractor-uses
- Cuidadores: https://www.caregiveraction.org/wp-content/uploads/2026/05/CIC-Survey-2026.pdf
- WhatsApp prohíbe bots de propósito general desde 15-01-2026: https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform/
- Panel de Deska: https://deska.dev/docs/tutorial-first-panel y https://deska.dev/docs/panel-mcp
