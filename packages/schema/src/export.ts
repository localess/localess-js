import type { SchemaDeprecatable, SchemaExport, SchemaField } from '@localess/model';

import type { LocalessSchemaConfig } from './define.js';

/**
 * Convert a schema config into the Localess wire format (SchemaExport[]) accepted by
 * the push endpoint and produced by the pull endpoint. Pure data transformation.
 */
export function toSchemaExport(config: LocalessSchemaConfig): SchemaExport[] {
  return config.schemas.map(schema => storedSchema(stripUndefined({ ...schema }) as SchemaExport));
}

/** As Localess stores it: a switch that is off is the same as none, and a message of what is not deprecated is not kept. */
function storedSchema(schema: SchemaExport): SchemaExport {
  const own = withoutIdleDeprecation(schema);
  if (own.type === 'enum') return { ...own, ...(own.values && { values: own.values.map(withoutIdleDeprecation) }) };
  return { ...own, ...(own.fields && { fields: own.fields.map(storedField) }) };
}

function storedField(field: SchemaField): SchemaField {
  const kept: SchemaField & { translatable?: boolean } = { ...withoutIdleDeprecation(field) };
  if (!kept.required) delete kept.required;
  if (!kept.translatable) delete kept.translatable;
  return kept;
}

function withoutIdleDeprecation<T extends SchemaDeprecatable>(it: T): T {
  if (it.deprecated) return it;
  const { deprecated: _off, deprecatedDescription: _message, ...kept } = it;
  return kept as T;
}

function stripUndefined<T extends Record<string, unknown>>(value: T): T {
  for (const key of Object.keys(value)) {
    if (value[key as keyof T] === undefined) {
      delete value[key as keyof T];
    } else if (Array.isArray(value[key as keyof T])) {
      value[key as keyof T] = (value[key as keyof T] as unknown[]).map(item =>
        item !== null && typeof item === 'object' ? stripUndefined({ ...(item as Record<string, unknown>) }) : item
      ) as T[keyof T];
    }
  }
  return value;
}
