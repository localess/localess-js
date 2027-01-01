import { describe, expect, it } from 'vitest';

import { defineConfig, defineEnum, defineSchema } from './define.js';
import { toSchemaExport } from './export.js';

describe('toSchemaExport', () => {
  it('emits wire-shaped exports and preserves order', () => {
    const ButtonType = defineEnum({ id: 'ButtonType', values: [{ name: 'P', value: 'primary' }] });
    const Button = defineSchema({
      id: 'Button',
      type: 'node',
      displayName: 'Button',
      fields: [{ name: 'kind', kind: 'option', source: ButtonType }],
    });
    expect(toSchemaExport(defineConfig({ schemas: [Button, ButtonType] }))).toEqual([
      { id: 'Button', type: 'node', displayName: 'Button', fields: [{ name: 'kind', kind: 'option', source: 'ButtonType' }] },
      { id: 'ButtonType', type: 'enum', values: [{ name: 'P', value: 'primary' }] },
    ]);
  });

  it('drops undefined-valued keys', () => {
    const Bare = defineSchema({ id: 'Bare', type: 'node', displayName: undefined });
    const [exported] = toSchemaExport(defineConfig({ schemas: [Bare] }));
    expect('displayName' in exported).toBe(false);
    expect('fields' in exported).toBe(false);
  });

  it('leaves out a message of what is not deprecated, and `deprecated: false`, as Localess does', () => {
    // A message without the mark is a type error: plain JavaScript can still have one.
    const idle = { deprecated: false, deprecatedDescription: 'Use lead' } as object;
    const gone = { deprecated: true, deprecatedDescription: 'Use blue' } as const;
    const Colors = defineEnum({
      id: 'Colors',
      ...idle,
      values: [
        { name: 'Red', value: 'red', ...idle },
        { name: 'Tan', value: 'tan', ...gone },
      ],
    });
    const Page = defineSchema({ id: 'Page', type: 'root', ...idle, fields: [{ name: 'title', kind: 'text', ...idle }] });
    expect(toSchemaExport(defineConfig({ schemas: [Page, Colors] }))).toEqual([
      { id: 'Page', type: 'root', fields: [{ name: 'title', kind: 'text' }] },
      {
        id: 'Colors',
        type: 'enum',
        values: [
          { name: 'Red', value: 'red' },
          { name: 'Tan', value: 'tan', ...gone },
        ],
      },
    ]);
  });

  it('leaves out a switch that is off, as Localess does, and keeps one that is on', () => {
    const Page = defineSchema({
      id: 'Page',
      type: 'root',
      fields: [
        { name: 'title', kind: 'text', required: false, translatable: false },
        { name: 'lead', kind: 'text', required: true, translatable: true },
        { name: 'body', kind: 'schemas', schemas: ['Card'], required: false },
      ],
    });
    expect(toSchemaExport(defineConfig({ schemas: [Page] }))).toEqual([
      {
        id: 'Page',
        type: 'root',
        fields: [
          { name: 'title', kind: 'text' },
          { name: 'lead', kind: 'text', required: true, translatable: true },
          { name: 'body', kind: 'schemas', schemas: ['Card'] },
        ],
      },
    ]);
  });

  it('leaves out what says nothing, as Localess does: empty texts and labels, and files of any type', () => {
    const file = { name: 'file', kind: 'asset' } as const;
    const Page = defineSchema({
      id: 'Page',
      type: 'root',
      displayName: '',
      description: '',
      labels: [],
      fields: [
        { ...file, fileType: 'any', displayName: '', description: '' },
        { name: 'photo', kind: 'assets', fileType: 'image', maxValues: 0 },
        { name: 'post', kind: 'reference', path: '' },
      ],
    });
    expect(toSchemaExport(defineConfig({ schemas: [Page] }))).toEqual([
      {
        id: 'Page',
        type: 'root',
        fields: [file, { name: 'photo', kind: 'assets', fileType: 'image', maxValues: 0 }, { name: 'post', kind: 'reference' }],
      },
    ]);
  });

  it('round-trips through JSON unchanged', () => {
    const Page = defineSchema({
      id: 'Page',
      type: 'root',
      previewField: 'title',
      fields: [
        { name: 'title', kind: 'text', required: true, translatable: true, maxLength: 50 },
        { name: 'blocks', kind: 'schemas', schemas: ['Button'] },
      ],
    });
    const exported = toSchemaExport(defineConfig({ schemas: [Page] }));
    expect(JSON.parse(JSON.stringify(exported))).toEqual(exported);
  });

  it('returns an empty array for an empty config', () => {
    expect(toSchemaExport(defineConfig({ schemas: [] }))).toEqual([]);
  });
});
