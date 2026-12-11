const CLASE = /^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/;
const PETICION = /^[A-Za-z0-9_-]{1,128}$/;

/** Only read diagnostic metadata. Never serialize the error, its message, stack or body. */
export function diagnosticoError(error: unknown): string {
  const partes: string[] = [];
  const vistos = new Set<object>();
  let actual = error;
  for (let profundidad = 0; profundidad < 4 && typeof actual === 'object' && actual !== null; profundidad++) {
    if (vistos.has(actual)) break;
    vistos.add(actual);
    try {
      const e = actual as Record<string, unknown>;
      const nombre = typeof e.name === 'string' && CLASE.test(e.name) ? e.name : 'Error';
      partes.push(`${profundidad === 0 ? 'clase' : 'causa'}=${nombre}`);
      const estado = e.statusCode ?? e.status;
      if (typeof estado === 'number' && Number.isInteger(estado) && estado >= 100 && estado <= 599) partes.push(`http=${estado}`);
      const cabeceras = e.responseHeaders;
      const h = typeof cabeceras === 'object' && cabeceras !== null ? cabeceras as Record<string, unknown> : {};
      const peticion = e.requestId ?? h['request-id'] ?? h['x-request-id'];
      if (typeof peticion === 'string' && PETICION.test(peticion)) partes.push(`peticion=${peticion}`);
      actual = e.cause;
    } catch { break; } // A malformed error must not break the run's error handling.
  }
  return partes.length ? partes.join(' ') : 'clase=Error';
}
