// Lectura del cuerpo con tope en bytes (10 R3: cuerpo de 512 bytes como máximo).
/**
 * Lee el cuerpo sin pasar de `maximo` bytes. Si la cabecera declara más, no lee nada; si el flujo trae más
 * (con o sin cabecera, que el cliente puede omitir o falsear), corta la lectura y cancela el resto.
 * Devuelve null cuando el cuerpo es demasiado grande o no se puede leer.
 */
export async function leerCuerpoAcotado(peticion: Request, maximo: number): Promise<string | null> {
  const declarado = Number(peticion.headers.get('content-length') ?? '0');
  if (declarado > maximo) {
    await peticion.body?.cancel().catch(() => undefined);
    return null;
  }
  if (!peticion.body) return '';
  const lector = peticion.body.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximo) {
        await lector.cancel().catch(() => undefined);
        return null;
      }
      partes.push(value);
    }
  } catch {
    return null;
  } finally {
    lector.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let desde = 0;
  for (const p of partes) { bytes.set(p, desde); desde += p.byteLength; }
  return new TextDecoder().decode(bytes);
}
