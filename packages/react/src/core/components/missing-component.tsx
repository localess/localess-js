import type { ComponentPropsWithoutRef } from 'react';

import { schemaTypeName } from '../utils/index.js';

const warned = new Set<string>();

export function missingComponentMessage(schema: string): string {
  return `[Localess] No component for schema "${schema}". Add a ${schemaTypeName(schema)} component to componentsDir, or register one for "${schema}" in components.`;
}

export function MissingComponent({ schema, ...attributes }: { schema: string } & ComponentPropsWithoutRef<'p'>) {
  if (!warned.has(schema)) {
    warned.add(schema);
    console.warn(missingComponentMessage(schema));
  }
  return (
    <p {...attributes}>
      No component for schema <b>{schema}</b>. Add a <b>{schemaTypeName(schema)}</b> component to <code>componentsDir</code>, or register
      one for <b>{schema}</b> in <code>components</code>.
    </p>
  );
}
