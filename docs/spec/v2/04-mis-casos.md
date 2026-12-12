# 04 · Mis casos, sin cuenta

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Nota del 12-12-2026: EV-40 y EV-41 están desactualizados.** El encabezado ya no muestra contador: el botón se llama «Mis casos» a secas (`tests/e2e/misCasos.spec.ts`). El caso se agrega a la lista al abrir `/caso/:id` o `/suscripcion/:id` (`src/components/misCasos/RegistrarCaso.tsx`); la página `/plazos/:id` no lo agrega. Manda el código.

> **Modificado por la revisión:** límites de abuso (R3), índice por correo (R4), resumen público (R6), secretos (R9). Ver [10-cambios-de-revision.md](10-cambios-de-revision.md), que manda sobre este documento.

No hay cuenta ni inicio de sesión. Quien tiene el enlace de un caso puede verlo (enlace con identificador largo y aleatorio, como hoy). «Mis casos» solo ayuda a no perder esos enlaces.

## 1. Lista en el navegador

Página `/mis-casos` y contador en el encabezado.

Se guarda en `localStorage`, clave `rl.casos.v1`:

```ts
type CasoGuardado = {
  tipo: 'reclamo' | 'suscripcion';
  id: string;
  titulo: string;        // «Tienda Centro», «Cine Demo»
  subtipo: 'defecto' | 'retracto' | 'plazos' | 'vuelo' | 'cobro' | null;
  guardadoEn: string;    // ISO
};
```

- Máximo 50, los más recientes primero. Sin nombre, correo, montos ni carta.
- **Cuándo se agrega**: al crear un caso y al abrir cualquier página de caso o de suscripción en este navegador (así el enlace que llega por correo queda guardado al abrirlo).
- **Estado al día**: al abrir `/mis-casos` se pide el resumen de cada uno. Reclamos: `GET /api/publico/casos/:id` (ya existe, sin datos personales). Suscripciones: `GET /api/publico/suscripciones/:id`, nueva, con la misma forma (`ResumenSuscripcion`: estado, texto del estado, servicio, próxima fecha, url). Las lecturas van en paralelo, con tope de 10 a la vez.
- Un caso que ya no existe (venció) se muestra como «Este caso ya no está guardado» con el botón **Quitar**.
- **Quitar de este dispositivo** borra la fila local. No borra el caso en el servidor, y la pantalla lo dice.
- Si `localStorage` no está disponible (modo privado estricto), la página lo explica: «Este navegador no guarda la lista. Usa "Envíame mis enlaces".»

### Qué muestra cada fila

| Dato | Ejemplo |
|---|---|
| Ícono del tipo | Ticket (reclamo), campana (suscripción), avión (vuelo), tarjeta (cobro), reloj (plazos) |
| Título | **Tienda Centro** |
| Chip de estado | Te toca a ti · Enviado · En preparación · Resuelto · Con un problema |
| Próximo paso | «Te recordamos revisar el 18 de diciembre» |
| Acción | **Abrir** |

Orden: primero los que están en «Te toca a ti»; después, por fecha.

Estado vacío: **«Todavía no tienes casos en este dispositivo.»** · botón **Subir una foto** · «¿Los hiciste en otro teléfono? Pide tus enlaces abajo.»

## 2. «Envíame mis enlaces»

Un campo de correo y un botón. Sirve para recuperar los casos en otro dispositivo o cuando el navegador borró lo local.

`POST /api/mis-enlaces` · cuerpo `{ correo }` · respuesta **siempre** `202 { ok: true }`.

- Texto tras enviar, sea cual sea el resultado: **«Si hay casos con ese correo, te llegan en unos minutos.»** Así no se revela qué correos tienen casos.
- El servidor busca en un índice `persona:{huella}` → conjunto de ids. La huella es `HMAC-SHA256(correo en minúsculas y sin espacios, CORREO_PEPPER)`: el correo no queda escrito en la clave. El índice se escribe cuando el caso recibe el correo de la persona (en la aprobación) y vence junto con el caso.
- El correo lista cada caso con su título, su estado y un botón **Abrir**. Asunto: «Tus enlaces de Reclamo Listo». Si no hay casos, no se envía nada.
- Límites: 3 solicitudes por correo por hora y 10 por IP por hora. Superado el límite, la respuesta sigue siendo `202`.
- El tiempo de respuesta no depende de si hay casos: el envío se hace después de responder (`after()`).
- **Modo demostración**: el correo solo sale si la dirección está en `ALLOWED_RECIPIENTS`. La pantalla lo avisa con la nota de demostración.

Los enlaces del correo son los enlaces normales del caso. No llevan token de acción ni vencen antes que el caso.

## 3. Higiene de los enlaces

- Identificador de 21 caracteres o más, aleatorio (ya se usa `nanoid`).
- `<meta name="robots" content="noindex">` y `Referrer-Policy: no-referrer` en las páginas de caso, de suscripción y de confirmación.
- Enlaces externos con `rel="noreferrer noopener"`.
- Ninguna acción que cambie algo se hace por GET (`05-correos-con-acciones.md`).
- Texto en la pantalla de enviado: **«No necesitas cuenta. Este enlace es tu caso: guárdalo. También te lo enviamos por correo.»**

## 4. Variables de entorno

| Variable | Para qué |
|---|---|
| `CORREO_PEPPER` | Secreto para la huella del correo. Obligatoria fuera de `USE_FAKES` |
| `MIS_ENLACES_LIMITE_HORA` | Opcional. Por defecto 3 |

## 5. Escenarios verificables

- **EV-40** Tras crear un reclamo, el contador del encabezado dice «Mis casos · 1» y `/mis-casos` lo lista con su estado.
- **EV-41** Abrir en un navegador limpio el enlace de un caso lo agrega a la lista de ese navegador.
- **EV-42** `localStorage` no contiene nombre, correo, montos ni texto de la carta.
- **EV-43** «Quitar de este dispositivo» lo saca de la lista; el enlace del caso sigue funcionando.
- **EV-44** `POST /api/mis-enlaces` responde `202` con el mismo cuerpo para un correo con casos, uno sin casos y uno mal escrito.
- **EV-45** Con un correo permitido y dos casos, llega un solo correo con dos enlaces.
- **EV-46** La cuarta solicitud del mismo correo en una hora no envía nada y responde `202`.
- **EV-47** Ninguna clave de Redis contiene un correo en texto legible.
- **EV-48** Un caso vencido aparece como «ya no está guardado» y se puede quitar.
- **EV-49** Las páginas de caso responden con `noindex` y `Referrer-Policy: no-referrer`.
