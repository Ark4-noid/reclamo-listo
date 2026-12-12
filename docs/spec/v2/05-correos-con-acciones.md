# 05 · Correos con acciones

> **Histórico:** describe el plan del día 11-12-2026; el comportamiento actual está en [la arquitectura técnica](../../tecnica/arquitectura.md). Sus estimaciones, banderas de despliegue y contratos propuestos no son una descripción del estado actual.

> **Modificado por la revisión:** registro pendiente/hecho (R1), GET sin efectos (R2), vida de los tokens (R8), secretos y EV-59 (R9). Ver [10-cambios-de-revision.md](10-cambios-de-revision.md), que manda sobre este documento.

Los correos de recordatorio traen botones para responder sin abrir la app: **Sí / No** en el seguimiento de un reclamo y **Cancelar / Mantener** en el aviso de una suscripción.

## 1. Regla de seguridad

**Un enlace de correo nunca ejecuta una acción con un GET.** Los filtros antispam, las vistas previas y los antivirus corporativos abren los enlaces por su cuenta: una acción por GET se ejecutaría sin la persona.

Cada botón abre una **página de confirmación** con la opción ya marcada. La acción solo ocurre cuando la persona toca **Confirmar**, que hace un POST.

```
Correo: [Sí, se resolvió]  →  GET /a/{token}  →  página con «Sí, se resolvió» marcado
                                                   [Confirmar]  →  POST /api/acciones
```

Son 2 toques (botón del correo y «Confirmar») en lugar de abrir la app, esperar la carga y responder.

## 2. Acciones

| Correo | Botón | `accion` | Efecto al confirmar |
|---|---|---|---|
| Seguimiento del reclamo | **Sí, se resolvió** | `caso.resuelto` | Igual que `POST /api/casos/:id/seguimiento { respuesta: 'resuelto' }` |
| Seguimiento del reclamo | **No me han respondido** | `caso.sin_respuesta` | Igual, con `sin_respuesta`: pasa a `escalado` |
| Aviso de suscripción | **Cancelar** | `suscripcion.cancelar` | Igual que `POST /api/suscripciones/:id/decidir { decision: 'cancelar' }` |
| Aviso de suscripción | **Mantener** | `suscripcion.mantener` | Igual, con `mantener` |
| Aviso de plazo (`06`) | **Hacer el reclamo** · **Arrepentirme** | — | Solo abren el caso. No son acciones: no llevan token |

La ruta nueva **llama a los mismos servicios** que las rutas actuales. No duplica reglas: las exclusiones, los candados y los efectos de `seguimiento` y `decidir` valen igual.

## 3. Token

Firmado, con vencimiento, sin estado en el servidor para validarlo.

```
token = base64url(carga) + "." + base64url(HMAC-SHA256(base64url(carga), ACTION_TOKEN_SECRET))
```

```ts
export const CargaAccion = z.object({
  v: z.literal(1),
  t: z.enum(['caso', 'suscripcion']),
  id: z.string(),                      // id del caso o de la suscripción
  a: z.enum(['resuelto', 'sin_respuesta', 'cancelar', 'mantener']),
  exp: z.number().int(),               // segundos desde 1970
  jti: z.string().min(16),             // identificador único del token
});
```

| Regla | Valor |
|---|---|
| Vencimiento | Seguimiento: 30 días desde el envío del recordatorio. Suscripción: hasta 7 días después del cobro |
| Comparación de la firma | En tiempo constante (`crypto.timingSafeEqual`) |
| Secreto | `ACTION_TOKEN_SECRET`, 32 bytes o más. Obligatorio fuera de `USE_FAKES`. Rotarlo invalida todos los enlaces vivos |
| Qué no lleva | Nombre, correo, montos. Solo identificadores |
| Largo | Menos de 300 caracteres: cabe en un enlace sin que el cliente de correo lo corte |

Los dos botones de un correo llevan tokens distintos (misma `id`, distinta `a`, distinto `jti`).

## 4. Página de confirmación (`GET /a/[token]`)

Página de servidor, **sin efectos**. Funciona sin JavaScript: el botón es un `<form method="post">`.

| Elemento | Texto |
|---|---|
| Encabezado | Marco común, sin navegación |
| Título (reclamo) | **Tu reclamo a {tienda}** |
| Título (suscripción) | **Tu suscripción a {servicio}** |
| Pregunta | «¿Te respondieron?» · «¿Qué hacemos con tu suscripción?» |
| Opciones | Las dos, como botones de opción. La del correo viene **marcada**; se puede cambiar antes de confirmar |
| Qué va a pasar | Una frase por opción: «Marcamos tu reclamo como resuelto.» · «Te mostramos tu queja ante Profeco, ya escrita.» · «Enviamos tu solicitud y te mostramos dónde terminar la cancelación en tu cuenta.» · «No hacemos nada. {servicio} te cobra {monto} el {fecha}.» |
| Botón | **Confirmar** |
| Enlace | **Abrir mi caso** (sin decidir) |

Cabeceras: `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`.

Si la persona cambia la opción marcada, el formulario envía el token del correo y la opción elegida. El servidor acepta la opción contraria **solo dentro del mismo par** (resuelto/sin_respuesta o cancelar/mantener).

Estados de la página:

| Situación | Lo que se ve |
|---|---|
| Token válido y acción posible | Lo descrito arriba |
| Firma inválida o formato roto | **«Este enlace no es válido.»** · botón **Ir al inicio**. Sin detalles |
| Token vencido | **«Este enlace venció.»** · botón **Abrir mi caso** (el enlace del caso sigue sirviendo) |
| Ya se decidió antes | **«Ya nos dijiste que {decisión}.»** · botón **Abrir mi caso**. Sin botón Confirmar |
| El caso ya no existe | **«No encontramos este caso.»** |

## 5. Confirmar (`POST /api/acciones`)

Cuerpo (formulario o JSON): `{ token, opcion? }`.

1. Valida firma y vencimiento. Si falla: `400 ENLACE_INVALIDO` o `410 ENLACE_VENCIDO`.
2. Marca el `jti` como usado: `SET accion:{jti} <resultado> NX EX <hasta exp>`.
3. Llama al servicio de dominio (`seguimiento` o `decidir`).
4. Responde `303` a la página del caso (formulario) o `200 { url }` (JSON).

### Idempotencia

| Caso | Resultado |
|---|---|
| El mismo POST dos veces (doble toque, reintento de red) | El segundo encuentra el `jti` usado y devuelve el mismo destino. No hay segundo efecto |
| Los dos botones del correo, uno tras otro | El segundo llega cuando el estado ya cambió: el servicio de dominio responde `DECISION_YA_TOMADA` o `ESTADO_INVALIDO` y la página muestra «Ya nos dijiste que…» |
| El servicio de dominio falla (por ejemplo, el correo de cancelación no sale) | El `jti` se libera para reintentar; la página muestra «No pudimos completar el paso. Inténtalo de nuevo.» |
| Dos pestañas confirman a la vez | Gana una (el `SET NX` es atómico); la otra ve el resultado de la primera |

La idempotencia final la dan los candados que ya existen en `seguimiento` y `decidir`. El `jti` evita trabajo repetido y da una respuesta estable.

Límite: 30 POST por IP por hora.

## 6. Cambios en los correos

Los dos correos conservan su asunto y su texto. Cambia el bloque de acción:

**Seguimiento del reclamo**

> Hola, {nombre}. El {fecha} enviamos tu reclamo a {tienda}. Revisa tu correo: ¿te respondieron?
>
> [ **Sí, se resolvió** ] [ **No me han respondido** ]
>
> Al tocar un botón te pedimos confirmar. O abre tu reclamo: {enlace}

**Aviso de suscripción**

> Hola, {nombre}. Tu prueba gratis de {servicio} termina el {fecha del cobro}. Ya dejamos lista la cancelación: tú decides.
>
> [ **Cancelar** ] [ **Mantener** ]
>
> No cancelamos nada sin ti. Al tocar un botón te pedimos confirmar.

- Los botones son enlaces con estilo (tablas y colores escritos directo), con texto plano alternativo que trae las dos URL.
- El enlace al caso se mantiene como tercera opción.
- Los correos son siempre claros, con el encabezado del libro de marca.

## 7. Escenarios verificables

- **EV-50** `GET /a/{token}` cien veces no cambia el estado del caso ni escribe en Redis.
- **EV-51** `HEAD` y `GET` con el agente de usuario de un filtro de correo: sin efectos, respuesta `200`.
- **EV-52** Abrir «Sí, se resolvió» muestra esa opción marcada; al confirmar, el caso queda en `resuelto`.
- **EV-53** Confirmar dos veces el mismo token: un solo cambio de estado y la misma página de destino.
- **EV-54** Confirmar «Cancelar» y después abrir «Mantener»: la segunda página dice «Ya nos dijiste que cancelas» y no ofrece confirmar. Sale un solo correo de cancelación.
- **EV-55** Un token con un carácter cambiado responde «Este enlace no es válido» y no revela si el caso existe.
- **EV-56** Un token vencido responde «Este enlace venció» y ofrece abrir el caso.
- **EV-57** Un token de reclamo no sirve para decidir una suscripción (la carga dice `t`).
- **EV-58** La página de confirmación funciona con JavaScript desactivado.
- **EV-59** Sin `ACTION_TOKEN_SECRET` en un entorno real, la app no arranca y dice qué variable falta.
- **EV-60** El texto del correo no contiene ninguna URL que cambie estado por GET (prueba sobre la plantilla).
