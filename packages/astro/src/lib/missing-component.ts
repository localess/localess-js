import { schemaTypeName } from '../index.js';

const warned = new Set<string>();

export type MissingComponent = { schema: string; typeName: string };

export function missingComponent(schema: string, warn = true): MissingComponent {
  const typeName = schemaTypeName(schema);
  if (warn && !warned.has(schema)) {
    warned.add(schema);
    console.warn(
      `[Localess] No component for schema "${schema}". Add a ${typeName} component to componentsDir, or register one for "${schema}" in components.`
    );
  }
  return { schema, typeName };
}
