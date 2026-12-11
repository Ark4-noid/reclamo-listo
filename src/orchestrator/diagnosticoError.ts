// Error names are data too: never accept an arbitrary identifier as a class name.
const CLASES = new Set([
  'Error', 'EvalError', 'RangeError', 'ReferenceError', 'SyntaxError', 'TypeError', 'URIError', 'AggregateError',
  'AbortError', 'TimeoutError', 'DOMException',
  'ErrorAgente', 'ErrorReclamo', 'CorridaObsoleta', 'TransicionInvalida', 'CierreSinRespuesta',
  'TranscripcionProveedorError', 'ErrorDeEntorno', 'ErrorResend',
  'AI_APICallError', 'AI_TypeValidationError', 'AI_JSONParseError', 'AI_NoObjectGeneratedError',
  'AI_RetryError', 'AI_InvalidArgumentError', 'AI_DownloadError', 'AI_InvalidDataContentError',
  'AI_NoSuchToolError', 'AI_InvalidToolInputError', 'AI_NoOutputGeneratedError',
  'AI_EmptyResponseBodyError', 'AI_InvalidPromptError', 'AI_InvalidResponseDataError',
  'AI_LoadAPIKeyError', 'AI_LoadSettingError', 'AI_NoContentGeneratedError', 'AI_NoSuchModelError',
  'AI_TooManyEmbeddingValuesForCallError', 'AI_UnsupportedFunctionalityError',
  'AI_InvalidMessageRoleError', 'AI_InvalidStreamPartError', 'AI_MessageConversionError',
  'AI_NoImageGeneratedError', 'AI_NoOutputSpecifiedError', 'AI_NoSpeechGeneratedError',
  'AI_NoSuchProviderError', 'AI_NoTranscriptGeneratedError', 'AI_ToolCallRepairError',
  'AI_ToolChoiceViolationError', 'AI_UnsupportedModelVersionError',
]);
// UUIDs or Anthropic-style request tokens; no free-form labels or long digit runs.
const PETICION = /^(?:[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}|req_[A-Za-z\d]{20,60})$/i;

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
      const nombre = typeof e.name === 'string' && CLASES.has(e.name) ? e.name : 'Error';
      partes.push(`${profundidad === 0 ? 'clase' : 'causa'}=${nombre}`);
      const estado = e.statusCode ?? e.status;
      if (typeof estado === 'number' && Number.isInteger(estado) && estado >= 100 && estado <= 599) partes.push(`http=${estado}`);
      const cabeceras = e.responseHeaders;
      const h = typeof cabeceras === 'object' && cabeceras !== null ? cabeceras as Record<string, unknown> : {};
      const peticion = h['request-id'] ?? h['x-request-id'];
      if (typeof peticion === 'string' && peticion.length <= 64 && PETICION.test(peticion) && !/\d{8}/.test(peticion)) partes.push(`peticion=${peticion}`);
      actual = e.cause;
    } catch { break; } // A malformed error must not break the run's error handling.
  }
  return partes.length ? partes.join(' ') : 'clase=Error';
}
