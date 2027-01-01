import type { SchemaDeprecatable, SchemaExport } from '@localess/model';

import type { LocalessSchemaConfig } from './define.js';

/**
 * Convert a schema config into the Localess wire format (SchemaExport[]) accepted by
 * the push endpoint and produced by the pull endpoint. Pure data transformation.
 */
export function toSchemaExport(config: LocalessSchemaConfig): SchemaExport[] {
  return config.schemas.map(schema => storedSchema(stripUndefined({ ...schema }) as SchemaExport));
}

/** The schema, its fields and its values as Localess stores and exports them, so that `schema diff` shows only what is meant. */
function storedSchema(schema: SchemaExport): SchemaExport {
  const own = storedSettings(schema);
  if (own.type === 'enum') return { ...own, ...(own.values && { values: own.values.map(storedSettings) }) };
  return { ...own, ...(own.fields && { fields: own.fields.map(storedSettings) }) };
}

const SWITCHES = ['required', 'translatable', 'deprecated'];
const OPTIONAL_TEXTS = ['displayName', 'description', 'deprecatedDescription', 'previewField', 'path'];

/** Whether a setting says the same as none: a switch that is off, an empty text, no labels, or files of any type. */
function isIdleSetting(key: string, value: unknown): boolean {
  if (SWITCHES.includes(key)) return value !== true;
  if (OPTIONAL_TEXTS.includes(key)) return !value;
  if (key === 'labels') return !Array.isArray(value) || value.length === 0;
  return key === 'fileType' && value === 'any';
}

/**
 * Only the settings that say something, as the platform's `storedSettings`: also no message of what is not deprecated.
 * A deprecated field that is `required` keeps it, for the push to refuse (`field/deprecated-required`).
 */
function storedSettings<T extends SchemaDeprecatable>(it: T): T {
  const idle = (key: string, value: unknown) => isIdleSetting(key, value) || (key === 'deprecatedDescription' && !it.deprecated);
  return Object.fromEntries(Object.entries(it).filter(([key, value]) => !idle(key, value))) as T;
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
