// Next ejecuta `register()` una vez, al iniciar cada instancia del servidor y antes de atender peticiones.
// Aquí se valida el entorno: con una variable obligatoria faltante o EMAIL_MODE distinto de 'demo',
// la aplicación no arranca y el registro dice cuál (docs/spec/06-api-y-contratos.md, sección 6).
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { validarArranque } = await import('@/lib/env');
  validarArranque();
}
