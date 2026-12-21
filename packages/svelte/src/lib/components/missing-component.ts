const warned = new Set<string>();

export function warnMissingComponent(schema: string): string {
  if (!warned.has(schema)) {
    warned.add(schema);
    console.warn(`[Localess] No component for schema "${schema}". Register a component for "${schema}".`);
  }
  return schema;
}
