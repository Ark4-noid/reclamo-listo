// Estilos de marca 2.0 para los correos. Van en línea: los clientes de correo no leen hojas de estilo ni variables.

/** Tinta (`--ui-primary`) y su texto (`--ui-on-primary`) del tema claro: contraste de 16:1 o más. */
export const TINTA_CORREO = '#1B1A17';
export const SOBRE_TINTA_CORREO = '#FFFCF6';

/** Botón principal de un correo («Abrir mi reclamo», «Abrir mi caso»): píldora de tinta, igual al botón primario de la app. */
export const ESTILO_BOTON_CORREO =
  `display:inline-block;background:${TINTA_CORREO};color:${SOBRE_TINTA_CORREO};text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:bold`;
