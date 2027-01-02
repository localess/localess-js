import type { ContentAsset, ContentLink, ContentReference, ContentRichText } from '@localess/model';
import type { AssetFileType, SchemaFieldKind } from '@localess/model';
import { describe, expectTypeOf, it } from 'vitest';

import { defineConfig, defineEnum, defineSchema, type SchemaFieldInput } from './define.js';
import type { FIELD_KINDS } from './field-kinds.test.js';
import type { InferContent } from './infer.js';

type Flat<T> = { [K in keyof T]: T[K] } & {};
type Table = typeof FIELD_KINDS;
type InputOf<K extends SchemaFieldKind> = Extract<SchemaFieldInput, { kind: K }>;
// A key the kind can set: present, and not typed `never` as `translatable` is on reference/references/schema/schemas.
type SettableKeys<K extends SchemaFieldKind> = {
  [P in keyof InputOf<K>]-?: [Exclude<InputOf<K>[P], undefined>] extends [never] ? never : P;
}[keyof InputOf<K>];
type RangeKeys = {
  length: 'minLength' | 'maxLength';
  value: 'minValue' | 'maxValue';
  values: 'minValues' | 'maxValues';
  date: 'minDate' | 'maxDate';
};
type ExpectedKeys<K extends SchemaFieldKind> =
  | 'name'
  | 'kind'
  | 'displayName'
  | 'description'
  | 'required'
  | 'deprecated'
  | 'deprecatedDescription'
  | (Table[K]['translatable'] extends true ? 'translatable' : never)
  | (Table[K]['range'] extends keyof RangeKeys ? RangeKeys[Table[K]['range']] : never)
  | Table[K]['own'][number];

describe('every field kind', () => {
  it('has a row in FIELD_KINDS', () => {
    expectTypeOf<keyof Table>().toEqualTypeOf<SchemaFieldKind>();
  });

  it('takes exactly the properties its row lists, and no other', () => {
    expectTypeOf<{ [K in SchemaFieldKind]: SettableKeys<K> }>().toEqualTypeOf<{ [K in SchemaFieldKind]: ExpectedKeys<K> }>();
  });

  it('types its own properties', () => {
    expectTypeOf<InputOf<'asset'>['fileType']>().toEqualTypeOf<AssetFileType | undefined>();
    expectTypeOf<InputOf<'assets'>['fileType']>().toEqualTypeOf<AssetFileType | undefined>();
    expectTypeOf<InputOf<'reference'>['path']>().toEqualTypeOf<string | undefined>();
    expectTypeOf<InputOf<'references'>['path']>().toEqualTypeOf<string | undefined>();
  });

  const Size = defineEnum({
    id: 'Size',
    values: [
      { name: 'Small', value: 's' },
      { name: 'Medium', value: 'm' },
    ],
  });
  const Card = defineSchema({ id: 'Card', type: 'node', fields: [{ name: 'title', kind: 'text', required: true }] });
  type CardContent = { _id: string; _schema: 'Card'; title: string };
  type Values = {
    textValue: string;
    textareaValue: string;
    richtextValue: ContentRichText;
    markdownValue: string;
    numberValue: number;
    colorValue: string;
    dateValue: string;
    datetimeValue: string;
    booleanValue: boolean;
    optionValue: 's' | 'm';
    optionsValue: ('s' | 'm')[];
    linkValue: ContentLink;
    referenceValue: ContentReference;
    referencesValue: ContentReference[];
    assetValue: ContentAsset;
    assetsValue: ContentAsset[];
    schemaValue: CardContent;
    schemasValue: CardContent[];
  };

  it('infers the content of each kind, required', () => {
    const Page = defineSchema({
      id: 'Page',
      type: 'root',
      fields: [
        { name: 'textValue', kind: 'text', required: true },
        { name: 'textareaValue', kind: 'textarea', required: true },
        { name: 'richtextValue', kind: 'richtext', required: true },
        { name: 'markdownValue', kind: 'markdown', required: true },
        { name: 'numberValue', kind: 'number', required: true },
        { name: 'colorValue', kind: 'color', required: true },
        { name: 'dateValue', kind: 'date', required: true },
        { name: 'datetimeValue', kind: 'datetime', required: true },
        { name: 'booleanValue', kind: 'boolean', required: true },
        { name: 'optionValue', kind: 'option', source: Size, required: true },
        { name: 'optionsValue', kind: 'options', source: Size, required: true },
        { name: 'linkValue', kind: 'link', required: true },
        { name: 'referenceValue', kind: 'reference', required: true },
        { name: 'referencesValue', kind: 'references', required: true },
        { name: 'assetValue', kind: 'asset', required: true },
        { name: 'assetsValue', kind: 'assets', required: true },
        { name: 'schemaValue', kind: 'schema', schemas: [Card], required: true },
        { name: 'schemasValue', kind: 'schemas', schemas: [Card], required: true },
      ],
    });
    const config = defineConfig({ schemas: [Page, Card, Size] });
    void config;
    expectTypeOf<InferContent<typeof Page, typeof config>>().toEqualTypeOf<Flat<{ _id: string; _schema: 'Page' } & Values>>();
  });

  it('infers the content of each kind, optional', () => {
    const Page = defineSchema({
      id: 'Page',
      type: 'root',
      fields: [
        { name: 'textValue', kind: 'text' },
        { name: 'textareaValue', kind: 'textarea' },
        { name: 'richtextValue', kind: 'richtext' },
        { name: 'markdownValue', kind: 'markdown' },
        { name: 'numberValue', kind: 'number' },
        { name: 'colorValue', kind: 'color' },
        { name: 'dateValue', kind: 'date' },
        { name: 'datetimeValue', kind: 'datetime' },
        { name: 'booleanValue', kind: 'boolean' },
        { name: 'optionValue', kind: 'option', source: Size },
        { name: 'optionsValue', kind: 'options', source: Size },
        { name: 'linkValue', kind: 'link' },
        { name: 'referenceValue', kind: 'reference' },
        { name: 'referencesValue', kind: 'references' },
        { name: 'assetValue', kind: 'asset' },
        { name: 'assetsValue', kind: 'assets' },
        { name: 'schemaValue', kind: 'schema', schemas: [Card] },
        { name: 'schemasValue', kind: 'schemas', schemas: [Card] },
      ],
    });
    const config = defineConfig({ schemas: [Page, Card, Size] });
    void config;
    expectTypeOf<InferContent<typeof Page, typeof config>>().toEqualTypeOf<Flat<{ _id: string; _schema: 'Page' } & Partial<Values>>>();
  });
});
