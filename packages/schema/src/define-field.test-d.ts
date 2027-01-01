import { describe, expectTypeOf, it } from 'vitest';

import type { SchemaFieldInput } from './define.js';
import { defineEnum, defineField, defineSchema } from './define.js';

describe('defineField type-level behavior', () => {
  it('preserves literal types for name/kind/numeric extras', () => {
    const f = defineField({ name: 'amount', kind: 'number', minValue: 0 });
    expectTypeOf(f.name).toEqualTypeOf<'amount'>();
    expectTypeOf(f.kind).toEqualTypeOf<'number'>();
    expectTypeOf(f.minValue).toEqualTypeOf<0>();
  });

  it('catches a mismatched kind extra at the call site (number)', () => {
    // @ts-expect-error maxLength is not valid on a `number` field
    defineField({ name: 'amount', kind: 'number', maxLength: 5 });
  });

  it('catches a mismatched kind extra at the call site (text)', () => {
    // @ts-expect-error minValue is not valid on a `text` field
    defineField({ name: 'label', kind: 'text', minValue: 0 });
  });

  it('refuses a setting of another kind also beside one of its own', () => {
    // @ts-expect-error only a list has maxValues
    defineField({ name: 'image', kind: 'asset', fileType: 'image', maxValues: 3 });
    // @ts-expect-error only a list has maxValues
    defineField({ name: 'size', kind: 'option', source: 'Size', maxValues: 3 });
    // @ts-expect-error only a list has maxValues
    defineField({ name: 'hero', kind: 'schema', schemas: ['Leaf'], maxValues: 3 });
    // @ts-expect-error only dates have minDate
    defineField({ name: 'title', kind: 'text', maxLength: 50, minDate: '2026-01-01' });
  });

  it('takes the limits of each kind, and keeps them as written', () => {
    const images = defineField({ name: 'images', kind: 'assets', fileType: 'image', minValues: 1, maxValues: 3 });
    expectTypeOf(images.maxValues).toEqualTypeOf<3>();
    const starts = defineField({ name: 'starts', kind: 'datetime', required: true, minDate: '2026-01-01T09:00' });
    defineSchema({
      id: 'Page',
      type: 'root',
      fields: [
        images,
        starts,
        defineField({ name: 'sizes', kind: 'options', source: 'Size', maxValues: 2 }),
        defineField({ name: 'related', kind: 'references', path: 'blog', maxValues: 2 }),
        defineField({ name: 'blocks', kind: 'schemas', schemas: ['Leaf'], maxValues: 2 }),
      ],
    });
  });

  it('takes one fileType on asset/assets, and refuses the removed fileTypes', () => {
    defineField({ name: 'image', kind: 'asset', fileType: 'image' });
    defineField({ name: 'gallery', kind: 'assets', fileType: 'image' });
    // @ts-expect-error fileTypes was removed: an asset field takes one fileType
    defineField({ name: 'image', kind: 'asset', fileTypes: ['image'] });
  });

  it('refuses a deprecated field that is required, in a field literal of defineSchema too', () => {
    // @ts-expect-error a deprecated field can't be required
    defineField({ name: 'teaser', kind: 'text', deprecated: true, required: true });
    defineSchema({
      id: 'Page',
      type: 'root',
      // @ts-expect-error a deprecated field can't be required
      fields: [{ name: 'size', kind: 'option', source: 'Size', deprecated: true, required: true }],
    });
  });

  it('takes each of the two alone, or the other one off', () => {
    const flag = false as boolean;
    const off = defineField({ name: 'teaser', kind: 'text', deprecated: true, required: false });
    expectTypeOf(off.required).toEqualTypeOf<false>();
    defineField({ name: 'lead', kind: 'text', deprecated: false, required: true });
    // Nobody knows the value here: `validate()` checks it.
    defineField({ name: 'intro', kind: 'text', deprecated: flag, required: true });
    defineSchema({
      id: 'Page',
      type: 'root',
      fields: [off, { name: 'note', kind: 'text', deprecated: true }, { name: 'title', kind: 'text', required: true }],
    });
  });

  it('still requires option.source', () => {
    // @ts-expect-error source is required on `option` fields
    defineField({ name: 'opt', kind: 'option' });
  });

  it('requires schema/schemas.schemas', () => {
    // @ts-expect-error schemas is required on `schema` fields
    defineField({ name: 'hero', kind: 'schema' });
    // @ts-expect-error schemas is required on `schemas` fields
    defineField({ name: 'blocks', kind: 'schemas' });
  });

  it('rejects translatable on kinds the editor never translates', () => {
    // @ts-expect-error translatable is not valid on a `reference` field
    defineField({ name: 'author', kind: 'reference', translatable: true });
    // @ts-expect-error translatable is not valid on a `references` field
    defineField({ name: 'related', kind: 'references', translatable: true });
    // @ts-expect-error translatable is not valid on a `schema` field
    defineField({ name: 'hero', kind: 'schema', schemas: ['Leaf'], translatable: true });
    // @ts-expect-error translatable is not valid on a `schemas` field
    defineField({ name: 'blocks', kind: 'schemas', schemas: ['Leaf'], translatable: true });
  });

  it('still allows translatable on other kinds', () => {
    defineField({ name: 'title', kind: 'text', translatable: true });
    defineField({ name: 'image', kind: 'asset', translatable: true });
  });

  it('preserves the by-value enum ref literal on source', () => {
    const ButtonType = defineEnum({ id: 'ButtonType', values: [{ name: 'P', value: 'primary' }] });
    const f = defineField({ name: 'kind', kind: 'option', source: ButtonType });
    expectTypeOf(f.source).toEqualTypeOf<typeof ButtonType>();
  });

  it('preserves a by-value schemas ref array literal, normalized through defineSchema', () => {
    const Leaf = defineSchema({ id: 'Leaf', type: 'node' });
    const Twig = defineSchema({ id: 'Twig', type: 'node' });
    const f = defineField({ name: 'children', kind: 'schemas', schemas: [Leaf, Twig] });
    expectTypeOf(f.schemas).toEqualTypeOf<readonly [typeof Leaf, typeof Twig]>();

    const Branch = defineSchema({ id: 'Branch', type: 'node', fields: [f] });
    expectTypeOf(Branch.fields[0].schemas).toEqualTypeOf<['Leaf', 'Twig']>();
  });

  it('is directly usable as a defineSchema fields[] element, mixed with raw literals', () => {
    const f = defineField({ name: 'amount', kind: 'number', minValue: 0 });
    const fields: readonly SchemaFieldInput[] = [f, { name: 'label', kind: 'text' }];
    void fields;
  });
});
