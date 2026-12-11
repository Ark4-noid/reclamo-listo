// Reglas de esquema de las acciones de Deska (https://deska.dev/docs/panel-mcp, leída el 11-12-2026)
// y un validador mínimo para comprobar que cada respuesta cumple su `output`.
export type Nodo = {
  type: 'object' | 'string' | 'number' | 'integer' | 'boolean' | 'array';
  properties?: Record<string, Nodo>;
  required?: string[];
  additionalProperties?: boolean;
  items?: Nodo;
  maxItems?: number;
  maxLength?: number;
  enum?: string[];
  minimum?: number;
  maximum?: number;
  description?: string;
  format?: string;
};

const PROHIBIDAS = ['$ref', 'oneOf', 'anyOf', 'allOf', 'minLength', 'pattern'];
const NOMBRE_PROPIEDAD = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const VALOR_ENUM = /^[A-Za-z0-9 ._-]{1,64}$/;

/** Errores de forma del esquema según las reglas de Deska. Vacío si cumple. */
export function erroresDeEsquema(n: Nodo, ruta = '$', nivel = 1): string[] {
  const e: string[] = [];
  if (nivel > 4) e.push(`${ruta}: más de 4 niveles`);
  if (Array.isArray(n.type)) e.push(`${ruta}: lista de tipos`);
  for (const k of PROHIBIDAS) if (k in n) e.push(`${ruta}: palabra prohibida ${k}`);
  if (n.description !== undefined && (n.description.length < 1 || n.description.length > 200)) e.push(`${ruta}: description`);
  switch (n.type) {
    case 'object': {
      const props = n.properties ?? {};
      if (Object.keys(props).length > 32) e.push(`${ruta}: más de 32 propiedades`);
      if (n.additionalProperties !== undefined && n.additionalProperties !== false) e.push(`${ruta}: additionalProperties`);
      for (const r of n.required ?? []) if (!(r in props)) e.push(`${ruta}: required ${r} no existe`);
      for (const [k, v] of Object.entries(props)) {
        if (!NOMBRE_PROPIEDAD.test(k)) e.push(`${ruta}.${k}: nombre`);
        e.push(...erroresDeEsquema(v, `${ruta}.${k}`, nivel + 1));
      }
      break;
    }
    case 'string':
      if (!n.maxLength || n.maxLength < 1 || n.maxLength > 4000) e.push(`${ruta}: maxLength`);
      if (n.enum) {
        if (n.enum.length < 1 || n.enum.length > 50) e.push(`${ruta}: enum`);
        for (const v of n.enum) if (!VALOR_ENUM.test(v)) e.push(`${ruta}: valor de enum ${v}`);
      }
      break;
    case 'array':
      if (!n.items) e.push(`${ruta}: items`);
      if (!n.maxItems || n.maxItems < 1 || n.maxItems > 100) e.push(`${ruta}: maxItems`);
      if (n.items) e.push(...erroresDeEsquema(n.items, `${ruta}[]`, nivel + 1));
      break;
    case 'number':
    case 'integer':
    case 'boolean':
      break;
    default:
      e.push(`${ruta}: tipo ${String(n.type)}`);
  }
  return e;
}

/** Errores de un valor contra su esquema. Vacío si cumple. */
export function erroresDeValor(n: Nodo, v: unknown, ruta = '$'): string[] {
  switch (n.type) {
    case 'object': {
      if (typeof v !== 'object' || v === null || Array.isArray(v)) return [`${ruta}: no es objeto`];
      const o = v as Record<string, unknown>;
      const props = n.properties ?? {};
      const e: string[] = [];
      for (const r of n.required ?? []) if (!(r in o)) e.push(`${ruta}: falta ${r}`);
      for (const [k, x] of Object.entries(o)) {
        const p = props[k];
        if (!p) e.push(`${ruta}: propiedad extra ${k}`);
        else e.push(...erroresDeValor(p, x, `${ruta}.${k}`));
      }
      return e;
    }
    case 'string':
      if (typeof v !== 'string') return [`${ruta}: no es texto`];
      if (n.maxLength && v.length > n.maxLength) return [`${ruta}: largo ${v.length} > ${n.maxLength}`];
      if (n.enum && !n.enum.includes(v)) return [`${ruta}: ${v} fuera del enum`];
      return [];
    case 'integer':
    case 'number':
      if (typeof v !== 'number' || !Number.isFinite(v)) return [`${ruta}: no es número`];
      if (n.type === 'integer' && !Number.isInteger(v)) return [`${ruta}: no es entero`];
      if (n.minimum !== undefined && v < n.minimum) return [`${ruta}: menor que el mínimo`];
      if (n.maximum !== undefined && v > n.maximum) return [`${ruta}: mayor que el máximo`];
      return [];
    case 'boolean':
      return typeof v === 'boolean' ? [] : [`${ruta}: no es booleano`];
    case 'array':
      if (!Array.isArray(v)) return [`${ruta}: no es lista`];
      if (n.maxItems && v.length > n.maxItems) return [`${ruta}: más de ${n.maxItems}`];
      return v.flatMap((x, i) => (n.items ? erroresDeValor(n.items, x, `${ruta}[${i}]`) : []));
    default:
      return [`${ruta}: tipo desconocido`];
  }
}
