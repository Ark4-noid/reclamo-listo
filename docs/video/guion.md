# Guion del video · v2

> **Histórico:** describe el plan o ensayo de video del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../tecnica/arquitectura.md). El video de entrega está enlazado en el README; este archivo no certifica el montaje final.

Reemplaza al guion v1 (`../spec/01-guion-demo.md`), que solo mostraba el reclamo por producto con falla. El caso de demostración sigue siendo el mismo (§1 de ese archivo): Mariana, la pantalla de 55" y el ticket ficticio.

## 1. Qué exige la entrega

| Requisito | Valor |
|---|---|
| Duración | **Hasta 2:00.** Objetivo: **1:55**, para tener margen ante cualquier diferencia de redondeo de la plataforma |
| Visibilidad | Visible sin cuenta: YouTube como «no listado», Loom, Drive o Vimeo. Se prueba en una ventana privada |
| Quién lo ve | Un jurado (mayoría mexicana) que solo ve el video y el código. Nadie presenta en vivo |
| Qué debe quedar claro | Qué es, para quién y cómo funciona por dentro (criterio «video y descripción», 10 puntos) |

El video también es la prueba de los otros criterios, así que el guion se ordena por puntos:

| Puntos | Criterio | Bloque que lo prueba |
|---|---|---|
| 30 | Resultado de punta a punta | C: la persona pide y recibe el trámite terminado, sin pasos a mano |
| 25 | Los agentes hacen el trabajo | C2 y D: se ve quién hace qué, con qué herramienta, y cómo se coordinan |
| 20 | Para el consumidor | C y E: teléfono, una foto, un botón, lenguaje sin tecnicismos |
| 15 | Originalidad | B, E y G: no es un chat; una puerta para cinco problemas; cómo se construyó |
| 10 | Video y descripción | Todo el video |
| +10 | Integrado a Deska | F: el panel y otro agente usando su acción |

## 2. Formato

- **Ni pitch puro ni clase técnica.** Es una demostración con una capa explicativa: primero se ve el resultado (lo que más puntos da) y después, en 20 segundos, por qué es confiable. Un pitch de inversión gasta segundos en mercado y modelo de negocio, y la rúbrica no los premia.
- **Nivel técnico: el de una persona curiosa.** Se nombran los agentes por lo que hacen («el que lee el ticket»), no por su tecnología. La única idea técnica que se dice en voz alta es la que nos diferencia: **la IA escribe, pero las cuentas las hace código verificado**.
- **Daniel aparece en cámara solo al abrir y al cerrar** (unos 14 segundos en total). El resto del tiempo la pantalla es de la app: si la cara ocupa la pantalla, no se ve el producto.
- La narración en off también es la voz de Daniel, para que suene a una sola persona.
- Horizontal 16:9, subtítulos quemados en español (muchos jurados ven sin sonido).
- En una esquina, durante todo el video: «Caso de demostración. El correo llega a un buzón de prueba.»

## 3. Guion

Unas 240 palabras, a un ritmo tranquilo de 2,2 palabras por segundo. Las palabras entre corchetes no se dicen.

| Tiempo | Bloque | Imagen | Voz |
|---|---|---|---|
| 0:00–0:07 | **A · Gancho** | Daniel a cámara, plano medio | «Compraste una pantalla, dejó de encender y reclamar parece un trámite eterno. Casi nadie lo termina.» |
| 0:07–0:12 | **B · Promesa** | Animación: el ticket dentado con el visto (el símbolo de la marca) y la frase «Una foto. Un equipo de agentes. Un botón tuyo.» | «Reclamo Listo no te explica cómo reclamar. Lo hace por ti.» |
| 0:12–0:21 | **C1 · Pedir** | Toma real con el celular: la mano fotografía el ticket impreso sobre la mesa. Corte a la grabación de la app: la foto entra, Mariana graba la nota de voz y el caso parte solo, con 3 s para deshacer | «Le sacas una foto a tu ticket y cuentas qué pasó.» [Se oye un trozo de la nota de voz] |
| 0:21–0:41 | **C2 · Los agentes trabajan** | Tablero real, acelerado (rótulo «×2»). En cada frase se resalta la tarjeta del agente que se nombra y la herramienta que ejecuta | «Un equipo de ocho agentes se reparte el trabajo. Uno lee el ticket y otro entiende tu relato. Este calcula tus plazos con la ley; este busca el canal oficial de la tienda y comprueba que exista. Uno escribe la carta y otro la revisa, dato por dato.» |
| 0:41–0:48 | **C3 · Aprobar** | Pantalla de aprobación: hechos, ley con su fuente, destinatario y carta. Toque en «Aprobar y enviar» | «Tú revisas y decides una sola cosa: enviarla.» |
| 0:48–0:59 | **C4 · Resultado** | Pantalla dividida: el buzón recibe el correo con el PDF y el ticket. Rótulo «Un minuto después (en la vida real, 5 días hábiles)». Toque en «No me han respondido» y aparece el texto de la queja | «Sale el correo con el PDF y tu ticket, y queda agendado el seguimiento. Si la tienda no responde, ya tienes escrita tu queja ante Profeco.» |
| 0:59–1:19 | **D · Por dentro** | Animación: los ocho agentes en cuatro parejas. Los cálculos salen de un bloque aparte, «código», hacia la carta; el Revisor marca en rojo una cifra que no coincide y la devuelve; al final, el candado de la aprobación | «Por dentro, la inteligencia artificial escribe, pero no hace las cuentas. Los plazos, los montos y los artículos los calcula código verificado contra la ley oficial, y el revisor rechaza cualquier cifra que no coincida. Y nada sale sin tu aprobación.» |
| 1:19–1:33 | **E · Una puerta, cinco caminos** | Animación del abanico: la foto entra y se abre en cinco caminos. Sobre cada uno, 2 s de la pantalla real: plazos con cuenta regresiva, compensación mínima del vuelo, la vía del cobro, el aviso de la suscripción | «Y es una sola puerta para cinco problemas: una falla, un plazo para arrepentirte, un vuelo retrasado, un cobro duplicado o una suscripción que quieres cancelar a tiempo. La foto decide el camino.» |
| 1:33–1:41 | **F · Deska** | Grabación real de Deska: el panel «Plazos del consumidor» y una tarea de Codex que llama a `calcular_plazos`. La consulta aparece en el panel | «Y en Deska, cualquier agente puede preguntarle a Reclamo Listo por tus plazos.» |
| 1:41–1:49 | **G · Cómo lo hicimos** | Animación corta del método (`../metodologia.md`): personas → orquestador → agentes en paralelo → pruebas → producción, con las cifras reales del repositorio | «Lo hicimos en tres días: dos personas dirigiendo un equipo de agentes que programó, probó y hasta vigiló las bases de la hackathon.» |
| 1:49–1:55 | **H · Cierre** | Daniel a cámara y, encima, la tarjeta final: marca, lema, enlace de la app, repositorio, equipo Shinsekai | «Reclamo Listo. Tú lo cuentas, nosotros reclamamos.» |

## 4. Qué depende de lo que funcione el sábado

El video solo muestra lo que funciona. Antes de grabar se revisa cada fila; si algo no está, se aplica el plan B **sin improvisar**.

| Si el sábado… | Entonces |
|---|---|
| La entrada única (bandera `ENTRADA_UNICA`) no está encendida | C1 usa el flujo actual: relato y foto, y el botón «Hacer mi reclamo». La voz no cambia |
| Una de las tres funciones nuevas no está encendida | En E se muestra la animación del camino, sin pantalla real, y se dice «y ya viene» en vez de nombrarlo. Si faltan dos o más, E se acorta a 8 s y D gana esos segundos |
| La nota de voz falla | C1 se graba con el relato escrito |
| El tablero no muestra ocho agentes | La cifra de la voz se ajusta a lo que se ve (`⚠ verificar`) |
| Deska no aprobó los paneles | F se graba igual: el panel cargado desde su carpeta funciona y la llamada de Codex es real. El rótulo dice «en revisión en Deska» |

Reglas que no cambian:

- La corrida de agentes se graba de una sola vez. Se puede acelerar con el rótulo «×2», pero no se editan los resultados.
- Nunca se dice «abogado» ni «presentamos tu queja»: Reclamo Listo escribe a la empresa y deja la queja lista para que la persona la presente.
- Cada artículo citado en pantalla lleva su fuente.
- `⚠ confirmar con Daniel`: el rol de David que se nombra en G («dos personas»).
