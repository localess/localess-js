import type { SchemaFieldKind } from '@localess/model';
import { describe, expect, it } from 'vitest';

import type { LocalessSchemaConfig } from './define.js';
import { toSchemaExport } from './export.js';
import { validate } from './validate.js';

interface KindRow {
  translatable: boolean;
  preview: boolean;
  range: 'length' | 'value' | 'values' | 'date' | null;
  own: readonly ('source' | 'schemas' | 'path' | 'fileType')[];
}

/**
 * What each field kind allows: `translatable`, being a schema's `previewField`, which pair of range keys, and the
 * properties of its own. `field-kinds.test-d.ts` checks the types against this table, so a kind added in
 * `@localess/model` fails to compile until it has a row.
 */
export const FIELD_KINDS = {
  text: { translatable: true, preview: true, range: 'length', own: [] },
  textarea: { translatable: true, preview: true, range: 'length', own: [] },
  richtext: { translatable: true, preview: false, range: 'length', own: [] },
  markdown: { translatable: true, preview: false, range: 'length', own: [] },
  number: { translatable: true, preview: true, range: 'value', own: [] },
  color: { translatable: true, preview: true, range: null, own: [] },
  date: { translatable: true, preview: true, range: 'date', own: [] },
  datetime: { translatable: true, preview: true, range: 'date', own: [] },
  boolean: { translatable: true, preview: true, range: null, own: [] },
  option: { translatable: true, preview: true, range: null, own: ['source'] },
  options: { translatable: true, preview: true, range: 'values', own: ['source'] },
  link: { translatable: true, preview: false, range: null, own: [] },
  reference: { translatable: false, preview: false, range: null, own: ['path'] },
  references: { translatable: false, preview: false, range: 'values', own: ['path'] },
  asset: { translatable: true, preview: false, range: null, own: ['fileType'] },
  assets: { translatable: true, preview: false, range: 'values', own: ['fileType'] },
  schema: { translatable: false, preview: false, range: null, own: ['schemas'] },
  schemas: { translatable: false, preview: false, range: 'values', own: ['schemas'] },
} as const satisfies Record<SchemaFieldKind, KindRow>;

const KINDS = Object.entries(FIELD_KINDS) as [SchemaFieldKind, KindRow][];

const RANGE_KEYS = {
  length: ['minLength', 'maxLength'],
  value: ['minValue', 'maxValue'],
  values: ['minValues', 'maxValues'],
  date: ['minDate', 'maxDate'],
} as const;

const Size = {
  id: 'Size',
  type: 'enum',
  values: [
    { name: 'Small', value: 's' },
    { name: 'Medium', value: 'm' },
  ],
} as const;
const Card = { id: 'Card', type: 'node', fields: [{ name: 'title', kind: 'text' }] } as const;

function fieldOf(kind: SchemaFieldKind, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const field: Record<string, unknown> = { name: 'value', kind };
  if (kind === 'option' || kind === 'options') field.source = 'Size';
  if (kind === 'schema' || kind === 'schemas') field.schemas = ['Card'];
  return { ...field, ...extra };
}

function configOf(kind: SchemaFieldKind, extra: Record<string, unknown> = {}, page: Record<string, unknown> = {}): LocalessSchemaConfig {
  const schemas: unknown[] = [{ id: 'Page', type: 'root', fields: [fieldOf(kind, extra)], ...page }, Size];
  if (kind === 'schema' || kind === 'schemas') schemas.push(Card);
  return { schemas } as LocalessSchemaConfig;
}

const codesOf = (config: LocalessSchemaConfig) => validate(config).issues.map(it => `${it.severity} ${it.code}`);

describe('every field kind', () => {
  it.each(KINDS)('%s: a minimal field passes, required or not', kind => {
    expect(codesOf(configOf(kind))).toEqual([]);
    expect(codesOf(configOf(kind, { required: true, displayName: 'Value', description: 'The value' }))).toEqual([]);
  });

  it.each(KINDS)('%s: translatable is accepted only by the kinds Localess translates', (kind, row) => {
    expect(codesOf(configOf(kind, { translatable: true }))).toEqual(row.translatable ? [] : ['error field/translatable-unsupported']);
    expect(codesOf(configOf(kind, { translatable: false }))).toEqual([]);
  });

  it.each(KINDS)('%s: can be the previewField only when Localess previews it', (kind, row) => {
    expect(codesOf(configOf(kind, {}, { previewField: 'value' }))).toEqual(row.preview ? [] : ['error schema/preview-field-kind']);
  });

  it.each(KINDS.filter(([, row]) => row.range !== null))('%s: its range must leave room for a value', (kind, row) => {
    const [min, max] = RANGE_KEYS[row.range!];
    const day = kind === 'datetime' ? ['2026-01-01T09:00', '2026-01-01T09:01'] : ['2026-01-01', '2026-01-02'];
    const [low, high] = row.range === 'date' ? day : [1, 2];
    expect(codesOf(configOf(kind, { [min]: low, [max]: high }))).toEqual([]);
    expect(codesOf(configOf(kind, { [min]: high, [max]: high }))).toEqual([]);
    expect(codesOf(configOf(kind, { [min]: high, [max]: low }))).toEqual(['error field/invalid-range']);
  });

  it.each(KINDS)('%s: is exported to Localess as written', kind => {
    const field = fieldOf(kind, {
      required: true,
      ...(FIELD_KINDS[kind].translatable ? { translatable: true } : {}),
      ...(kind === 'reference' || kind === 'references' ? { path: 'articles' } : {}),
      ...(kind === 'asset' || kind === 'assets' ? { fileType: 'image' } : {}),
    });
    const schemas: unknown[] = [{ id: 'Page', type: 'root', fields: [field] }];
    expect(toSchemaExport({ schemas } as LocalessSchemaConfig)).toEqual([{ id: 'Page', type: 'root', fields: [field] }]);
  });
});
