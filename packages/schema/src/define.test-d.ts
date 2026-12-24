import { describe, expectTypeOf, it } from 'vitest';

import { defineEnum, defineField, defineSchema } from './define.js';

describe('define type-level behavior', () => {
  it('preserves literals and normalizes refs to id literals', () => {
    const ButtonType = defineEnum({ id: 'ButtonType', values: [{ name: 'P', value: 'primary' }] });
    const Button = defineSchema({
      id: 'Button',
      type: 'node',
      fields: [{ name: 'kind', kind: 'option', source: ButtonType }],
    });
    expectTypeOf(Button.id).toEqualTypeOf<'Button'>();
    expectTypeOf(Button.fields[0].source).toEqualTypeOf<'ButtonType'>();
  });

  it('narrows per-kind extras', () => {
    // @ts-expect-error source is required on `option` fields
    defineSchema({ id: 'Bad2', type: 'node', fields: [{ name: 'opt', kind: 'option' }] });
  });

  it('rejects defaultValue, which Localess no longer has', () => {
    // @ts-expect-error defaultValue is not a field property
    defineSchema({ id: 'Bad3', type: 'node', fields: [{ name: 'title', kind: 'text', defaultValue: 'Untitled' }] });
    // @ts-expect-error defaultValue is not a field property
    defineField({ name: 'title', kind: 'text', defaultValue: 'Untitled' });
  });

  it('normalizes an options by-value ref to its id literal', () => {
    const StatusType = defineEnum({ id: 'StatusType', values: [{ name: 'D', value: 'draft' }] });
    const Card = defineSchema({
      id: 'Card',
      type: 'node',
      fields: [{ name: 'tags', kind: 'options', source: StatusType }],
    });
    expectTypeOf(Card.fields[0].source).toEqualTypeOf<'StatusType'>();
  });

  it('narrows options requiring source', () => {
    // @ts-expect-error source is required on `options` fields
    defineSchema({ id: 'Bad3', type: 'node', fields: [{ name: 'tags', kind: 'options' }] });
  });

  it('rejects translatable on a raw reference/schemas field literal', () => {
    // @ts-expect-error translatable is not valid on `reference` fields
    defineSchema({ id: 'Bad5', type: 'node', fields: [{ name: 'author', kind: 'reference', translatable: true }] });
    // @ts-expect-error translatable is not valid on `schemas` fields
    defineSchema({ id: 'Bad6', type: 'node', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['Leaf'], translatable: true }] });
  });

  it('narrows schemas requiring schemas', () => {
    // @ts-expect-error schemas is required on `schemas` fields
    defineSchema({ id: 'Bad4', type: 'node', fields: [{ name: 'blocks', kind: 'schemas' }] });
  });

  it('normalizes schemas by-value refs to id literals', () => {
    const Leaf = defineSchema({ id: 'Leaf', type: 'node' });
    const Twig = defineSchema({ id: 'Twig', type: 'node' });
    const Branch = defineSchema({
      id: 'Branch',
      type: 'node',
      fields: [{ name: 'children', kind: 'schemas', schemas: [Leaf, Twig] }],
    });
    expectTypeOf(Branch.fields[0].schemas).toEqualTypeOf<['Leaf', 'Twig']>();
  });

  it("restricts previewField to one of the schema's own field names", () => {
    const ButtonType = defineEnum({ id: 'ButtonType', values: [{ name: 'P', value: 'primary' }] });
    defineSchema({
      id: 'Button',
      type: 'node',
      previewField: 'label',
      fields: [
        defineField({ name: 'label', kind: 'text', required: true }),
        defineField({ name: 'type', kind: 'option', required: true, source: ButtonType }),
      ],
    });
  });

  it('rejects a previewField that does not match any field name', () => {
    defineSchema({
      id: 'Button',
      type: 'node',
      fields: [{ name: 'label', kind: 'text' }],
      // @ts-expect-error 'lbel' is not a name of any field in this schema
      previewField: 'lbel',
    });
  });

  it('rejects a previewField from another schema (no cross-schema leakage)', () => {
    defineSchema({
      id: 'Page',
      type: 'root',
      fields: [{ name: 'title', kind: 'text' }],
      // @ts-expect-error 'label' belongs to a different schema, not this one's fields
      previewField: 'label',
    });
  });

  it('falls back to plain string when fields is omitted', () => {
    defineSchema({ id: 'Empty', type: 'node', previewField: 'anything' });
  });

  it('rejects a property of another kind in a bare field literal', () => {
    defineSchema({
      id: 'Price',
      type: 'node',
      fields: [
        {
          name: 'amount',
          kind: 'number',
          // @ts-expect-error maxLength is not valid on a `number` field
          maxLength: 5,
        },
      ],
    });
    defineSchema({
      id: 'Media',
      type: 'node',
      fields: [
        {
          name: 'image',
          kind: 'asset',
          // @ts-expect-error fileTypes is no field property
          fileTypes: ['image'],
        },
      ],
    });
  });

  it('accepts a field typed as SchemaFieldInput', () => {
    const field: import('./define.js').SchemaFieldInput = { name: 'title', kind: 'text', maxLength: 5 };
    defineSchema({ id: 'Typed', type: 'node', fields: [field] });
  });

  it('rejects a mismatched kind extra when the field is checked directly against SchemaFieldInput', () => {
    const badField: import('./define.js').SchemaFieldInput = {
      name: 'num',
      kind: 'number',
      // @ts-expect-error maxLength is not valid on a `number` field
      maxLength: 5,
    };
    void badField;
  });
});
