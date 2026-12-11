import type { Library } from "@openuidev/react-lang";
import { kamodOpenUILibrary } from "./createLibrary.js";

type JsonSchema = {
  type?: string;
  default?: unknown;
  enum?: unknown[];
  const?: unknown;
  $ref?: string;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  allOf?: JsonSchema[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  description?: string;
};

export type ComponentArgument = {
  name: string;
  required: boolean;
  /** JSON value of the schema default, when the argument has one. */
  defaultValue?: unknown;
};

export type ComponentVariant = {
  prop: string;
  values: string[];
};

export type ComponentReferenceEntry = {
  name: string;
  description?: string;
  args: ComponentArgument[];
  children: string[];
  variants: ComponentVariant[];
};

function refName(schema: JsonSchema): string | undefined {
  if (typeof schema.$ref !== "string") return undefined;
  const name = schema.$ref.split("/").pop();
  return name || undefined;
}

function collectRefs(schema: JsonSchema | undefined, into: string[]): void {
  if (!schema || typeof schema !== "object") return;
  const name = refName(schema);
  if (name) {
    if (!into.includes(name)) into.push(name);
    return;
  }
  for (const option of [
    ...(schema.anyOf ?? []),
    ...(schema.oneOf ?? []),
    ...(schema.allOf ?? []),
  ]) {
    collectRefs(option, into);
  }
  if (schema.items) collectRefs(schema.items, into);
  for (const child of Object.values(schema.properties ?? {})) collectRefs(child, into);
}

function enumValues(schema: JsonSchema | undefined, seen = new Set<JsonSchema>()): string[] {
  if (!schema || seen.has(schema)) return [];
  seen.add(schema);
  if (Array.isArray(schema.enum)) return schema.enum.map((value) => String(value));
  if ("const" in schema && schema.const !== undefined) return [String(schema.const)];
  const nested = [...(schema.anyOf ?? []), ...(schema.oneOf ?? []), ...(schema.allOf ?? [])];
  if (nested.length === 0) return [];
  return nested.flatMap((option) => enumValues(option, seen));
}

/**
 * Positional arguments, defaults, allowed children, and enum variants from the
 * library JSON schema. Property order is the positional order.
 */
export function componentReference(
  library: Library = kamodOpenUILibrary,
): ComponentReferenceEntry[] {
  const document = library.toJSONSchema() as { $defs?: Record<string, JsonSchema> };
  const defs = document.$defs ?? {};
  const registered = new Set(Object.keys(library.components));
  return Object.keys(library.components).map((name) => {
    const definition = defs[name];
    const properties = definition?.properties ?? {};
    const required = new Set(definition?.required ?? []);
    const args = Object.entries(properties).map(([prop, schema]) => {
      const argument: ComponentArgument = { name: prop, required: required.has(prop) };
      if (schema && "default" in schema) argument.defaultValue = schema.default;
      return argument;
    });
    const children: string[] = [];
    for (const schema of Object.values(properties)) collectRefs(schema, children);
    const variants = Object.entries(properties).flatMap(([prop, schema]) => {
      const values = enumValues(schema);
      return values.length > 0 ? [{ prop, values }] : [];
    });
    return {
      name,
      description: definition?.description,
      args,
      children: children.filter((child) => registered.has(child)),
      variants,
    };
  });
}
