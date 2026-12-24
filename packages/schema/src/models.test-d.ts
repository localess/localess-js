import type { SchemaEnumValue, SchemaExport, SchemaField, TranslatableSchemaFieldKind } from '@localess/model';
import { describe, expectTypeOf, it } from 'vitest';

describe('wire models', () => {
  it('narrows fields by kind', () => {
    const field: SchemaField = { name: 'price', kind: 'number', minValue: 0 };
    expectTypeOf(field).toExtend<SchemaField>();
    // @ts-expect-error maxLength is not valid on a `number` field
    const bad: SchemaField = { name: 'price', kind: 'number', maxLength: 5 };
    void bad;
  });
  it('narrows option requiring source', () => {
    const field: SchemaField = { name: 'kind', kind: 'option', source: 'Type' };
    expectTypeOf(field).toExtend<SchemaField>();
    // @ts-expect-error source is required on an `option` field
    const bad: SchemaField = { name: 'kind', kind: 'option' };
    void bad;
  });
  it('narrows link with no extra properties', () => {
    const field: SchemaField = { name: 'cta', kind: 'link' };
    expectTypeOf(field).toExtend<SchemaField>();
    // @ts-expect-error path is not valid on a `link` field (that belongs to `reference`/`references`)
    const bad: SchemaField = { name: 'cta', kind: 'link', path: 'x' };
    void bad;
  });
  it('narrows asset to a closed fileType literal union', () => {
    const field: SchemaField = { name: 'hero', kind: 'asset', fileType: 'image' };
    expectTypeOf(field).toExtend<SchemaField>();
    // @ts-expect-error 'PDF' is not a valid AssetFileType
    const bad: SchemaField = { name: 'hero', kind: 'asset', fileType: 'PDF' };
    void bad;
  });
  it('carries translatable only on translatable kinds', () => {
    const text: SchemaField = { name: 'title', kind: 'text', translatable: true };
    const asset: SchemaField = { name: 'image', kind: 'asset', translatable: true };
    void text;
    void asset;
    // @ts-expect-error translatable is not valid on a `reference` field
    const reference: SchemaField = { name: 'author', kind: 'reference', translatable: true };
    // @ts-expect-error translatable is not valid on a `schemas` field
    const blocks: SchemaField = { name: 'blocks', kind: 'schemas', schemas: ['Leaf'], translatable: true };
    void reference;
    void blocks;
  });
  it('TranslatableSchemaFieldKind matches the kinds whose interface has translatable', () => {
    type KindsWithTranslatable =
      Extract<SchemaField, { translatable?: boolean }> extends infer F
        ? F extends { kind: infer K }
          ? 'translatable' extends keyof F
            ? K
            : never
          : never
        : never;
    expectTypeOf<TranslatableSchemaFieldKind>().toEqualTypeOf<KindsWithTranslatable>();
  });
  it('requires name and value strings on SchemaEnumValue', () => {
    const value: SchemaEnumValue = { name: 'Primary', value: 'primary' };
    expectTypeOf(value).toExtend<SchemaEnumValue>();
    // @ts-expect-error value must be a string
    const bad: SchemaEnumValue = { name: 'Primary', value: 1 };
    void bad;
  });
  it('discriminates export by type', () => {
    const e: SchemaExport = { id: 'ButtonType', type: 'enum', values: [{ name: 'A', value: 'a' }] };
    // @ts-expect-error fields is not valid on an `enum` export
    const bad: SchemaExport = { id: 'ButtonType', type: 'enum', fields: [] };
    void e;
    void bad;
  });
});
