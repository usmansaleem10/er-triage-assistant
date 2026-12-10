import { z } from 'zod';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/**
 * Converts a Zod schema to the JSON schema dialect accepted by OpenAI strict structured outputs:
 * every object closes additional properties and lists all of its keys as required.
 */
export function toStrictJsonSchema(schema: z.ZodType): Record<string, Json> {
  const json = z.toJSONSchema(schema, { target: 'draft-7', io: 'output' }) as Record<string, Json>;
  delete json.$schema;
  return strictify(json) as Record<string, Json>;
}

function strictify(node: Json): Json {
  if (Array.isArray(node)) return node.map(strictify);
  if (node === null || typeof node !== 'object') return node;
  const out: Record<string, Json> = {};
  for (const [key, value] of Object.entries(node)) out[key] = strictify(value);
  if (
    out.type === 'object' &&
    out.properties &&
    typeof out.properties === 'object' &&
    !Array.isArray(out.properties)
  ) {
    out.additionalProperties = false;
    out.required = Object.keys(out.properties);
  }
  return out;
}
