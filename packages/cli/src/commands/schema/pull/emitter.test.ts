import type { SchemaExport, SchemaField } from '@localess/model';
import { describe, expect, it } from 'vitest';

import { emitSchemaFiles, PULL_MARKER, toKebabCase } from './emitter';

/** Asserts each `key:` in `keys` appears in `content`, in that order — a property-order regression guard. */
function expectKeyOrder(content: string, keys: string[]): void {
  const positions = keys.map(key => content.indexOf(`${key}:`));
  expect(positions.every(p => p !== -1)).toBe(true);
  for (let i = 1; i < positions.length; i++) {
    expect(positions[i]).toBeGreaterThan(positions[i - 1]);
  }
}

describe('toKebabCase', () => {
  it('converts PascalCase ids to kebab-case file names', () => {
    expect(toKebabCase('ButtonType')).toBe('button-type');
    expect(toKebabCase('Page')).toBe('page');
  });
});

describe('emitSchemaFiles', () => {
  const schemas: SchemaExport[] = [
    { id: 'ButtonType', type: 'enum', values: [{ name: 'Primary', value: 'primary' }] },
    {
      id: 'Button',
      type: 'node',
      displayName: 'Button',
      fields: [
        { name: 'label', kind: 'text', required: true, maxLength: 50 },
        { name: 'kind', kind: 'option', source: 'ButtonType' },
      ],
    },
    { id: 'Page', type: 'root', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['Button'] }] },
  ];

  it('emits one file per schema plus index.ts, each with the marker', () => {
    const files = emitSchemaFiles(schemas);
    expect([...files.keys()].sort()).toEqual(['button-type.ts', 'button.ts', 'index.ts', 'page.ts']);
    for (const content of files.values()) {
      expect(content.startsWith(PULL_MARKER)).toBe(true);
    }
  });

  it('emits by-value refs as imports of the referenced definitions', () => {
    const files = emitSchemaFiles(schemas);
    const button = files.get('button.ts')!;
    expect(button).toContain(`import { ButtonType } from './button-type';`);
    expect(button).toContain('source: ButtonType');
    const page = files.get('page.ts')!;
    expect(page).toContain(`import { Button } from './button';`);
    expect(page).toContain('schemas: [Button]');
  });

  it('imports the files by their .ts name with tsExtensions, and changes nothing else', () => {
    const files = emitSchemaFiles(schemas, undefined, true);
    expect(files.get('button.ts')).toContain(`import { ButtonType } from './button-type.ts';`);
    expect(files.get('page.ts')).toContain(`import { Button } from './button.ts';`);
    expect(files.get('index.ts')).toContain(`import { Page } from './page.ts';`);
    const withoutEndings = new Map([...files].map(([name, content]) => [name, content.replaceAll(".ts';", "';")]));
    expect(withoutEndings).toEqual(emitSchemaFiles(schemas));
  });

  it('prints an enum values array with one value per line', () => {
    const files = emitSchemaFiles([
      {
        id: 'ButtonType',
        type: 'enum',
        displayName: 'Button Type',
        values: [
          { name: 'Primary', value: 'primary' },
          { name: 'Secondary', value: 'secondary' },
        ],
      },
    ]);
    const buttonType = files.get('button-type.ts')!;
    expect(buttonType).toContain(
      "values: [\n    { name: 'Primary', value: 'primary' },\n    { name: 'Secondary', value: 'secondary' },\n  ],"
    );
  });

  it('keeps a single-value enum values array on one line entry, still using the array form', () => {
    const files = emitSchemaFiles([{ id: 'Solo', type: 'enum', values: [{ name: 'Only', value: 'only' }] }]);
    expect(files.get('solo.ts')).toContain("values: [\n    { name: 'Only', value: 'only' },\n  ],");
  });

  it('prints an empty values array inline', () => {
    const files = emitSchemaFiles([{ id: 'Empty2', type: 'enum', values: [] }]);
    expect(files.get('empty2.ts')).toContain('values: [],');
  });

  it('keeps primitive arrays (e.g. labels) inline, not one per line', () => {
    const files = emitSchemaFiles([{ id: 'Labeled', type: 'node', labels: ['button', 'ui'] }]);
    expect(files.get('labeled.ts')).toContain("labels: ['button', 'ui'],");
  });

  it('wraps each field in defineField instead of a bare object literal', () => {
    const files = emitSchemaFiles(schemas);
    const button = files.get('button.ts')!;
    expect(button).toContain(`import { defineField, defineSchema } from '@localess/schema';`);
    expect(button).toContain(`defineField({ name: 'label', kind: 'text', required: true, maxLength: 50 }),`);
    expect(button).toContain(`defineField({ name: 'kind', kind: 'option', source: ButtonType }),`);
  });

  it('carries what is deprecated: a schema, an enum and one of its values', () => {
    const gone = { deprecated: true, deprecatedDescription: 'Use blue' };
    const files = emitSchemaFiles([
      { id: 'Banner', type: 'node', ...gone },
      { id: 'Colors', type: 'enum', ...gone, values: [{ name: 'Red', value: 'red', ...gone }] },
    ]);
    const own = "  deprecated: true,\n  deprecatedDescription: 'Use blue',\n";
    expect(files.get('banner.ts')).toContain(`  type: 'node',\n${own}`);
    expect(files.get('colors.ts')).toContain(own);
    expect(files.get('colors.ts')).toContain("{ name: 'Red', value: 'red', deprecated: true, deprecatedDescription: 'Use blue' }");
  });

  it('wraps a defineField call onto multiple lines when it would exceed the print width', () => {
    const files = emitSchemaFiles([
      {
        id: 'Button',
        type: 'node',
        fields: [
          // Deliberately scrambled key order — output must follow the UI order regardless.
          {
            deprecatedDescription: 'Use title',
            deprecated: true,
            maxLength: 30,
            description: 'Text that will appear inside the button',
            minLength: 3,
            kind: 'text',
            translatable: true,
            required: true,
            displayName: 'Label',
            name: 'label',
          },
        ],
      },
    ]);
    const button = files.get('button.ts')!;
    expect(button).toContain(
      [
        '    defineField({',
        "      name: 'label',",
        "      kind: 'text',",
        "      displayName: 'Label',",
        '      required: true,',
        '      translatable: true,',
        "      description: 'Text that will appear inside the button',",
        '      deprecated: true,',
        "      deprecatedDescription: 'Use title',",
        '      minLength: 3,',
        '      maxLength: 30,',
        '    }),',
      ].join('\n')
    );
  });

  it("orders defineField properties to match the Localess editor UI, not the wire object's own key order", () => {
    // Scrambled input covering every ordered property.
    const field = {
      fileType: 'image',
      path: 'a/b',
      schemas: ['Other'],
      source: 'SomeEnum',
      maxValues: 5,
      minValues: 1,
      maxDate: '2026-12-31',
      minDate: '2026-01-01',
      maxLength: 10,
      minLength: 2,
      maxValue: 100,
      minValue: 0,
      description: 'd',
      translatable: true,
      required: true,
      displayName: 'D',
      kind: 'text',
      name: 'n',
    } as unknown as SchemaField;
    const files = emitSchemaFiles([{ id: 'X', type: 'node', fields: [field] }]);
    expectKeyOrder(files.get('x.ts')!, [
      'name',
      'kind',
      'displayName',
      'required',
      'translatable',
      'description',
      'minValue',
      'maxValue',
      'minLength',
      'maxLength',
      'minDate',
      'maxDate',
      'minValues',
      'maxValues',
      'source',
      'schemas',
      'path',
      'fileType',
    ]);
  });

  it('emits defineEnum properties in id, displayName, description, labels, values order (locked — should not change)', () => {
    const files = emitSchemaFiles([
      {
        id: 'Status',
        type: 'enum',
        displayName: 'Status',
        description: 'Status options',
        labels: ['status'],
        values: [{ name: 'Draft', value: 'draft' }],
      },
    ]);
    expectKeyOrder(files.get('status.ts')!, ['id', 'displayName', 'description', 'labels', 'values']);
  });

  it('emits defineSchema properties in id, type, displayName, description, labels, previewField, fields order (locked — should not change)', () => {
    const files = emitSchemaFiles([
      {
        id: 'Button',
        type: 'node',
        displayName: 'Button',
        description: 'A button',
        labels: ['button'],
        previewField: 'label',
        fields: [{ name: 'label', kind: 'text' }],
      },
    ]);
    expectKeyOrder(files.get('button.ts')!, ['id', 'type', 'displayName', 'description', 'labels', 'previewField', 'fields']);
  });

  it('keeps a short defineField call on one line', () => {
    const files = emitSchemaFiles([{ id: 'Button', type: 'node', fields: [{ name: 'link', kind: 'link' }] }]);
    expect(files.get('button.ts')).toContain(`    defineField({ name: 'link', kind: 'link' }),`);
  });

  it('respects a custom printWidth instead of a hardcoded value', () => {
    const mediumField: SchemaExport[] = [
      {
        id: 'Button',
        type: 'node',
        fields: [{ name: 'type', kind: 'option', displayName: 'Type', required: true, source: 'ButtonType' }],
      },
    ];
    // Under the default (80): wraps. Under a wider printWidth (140): stays on one line.
    const atDefault = emitSchemaFiles(mediumField).get('button.ts')!;
    expect(atDefault).toContain('defineField({\n');
    const atWide = emitSchemaFiles(mediumField, 140).get('button.ts')!;
    expect(atWide).toContain(
      `    defineField({ name: 'type', kind: 'option', displayName: 'Type', required: true, source: 'ButtonType' }),`
    );
  });

  it('does not import defineField for a schema with no fields', () => {
    const files = emitSchemaFiles([{ id: 'Empty', type: 'node' }]);
    const empty = files.get('empty.ts')!;
    expect(empty).toContain(`import { defineSchema } from '@localess/schema';`);
    expect(empty).not.toContain('defineField');
  });

  it('keeps unresolvable refs as strings', () => {
    const files = emitSchemaFiles([{ id: 'Lone', type: 'node', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['Ghost'] }] }]);
    expect(files.get('lone.ts')).toContain(`schemas: ['Ghost']`);
  });

  it('drops translatable from reference/references/schema/schemas fields, keeping it elsewhere', () => {
    const files = emitSchemaFiles([
      {
        id: 'Lone',
        type: 'node',
        fields: [
          // Leftover flags the server may still hold: the wire type no longer allows them here.
          { name: 'author', kind: 'reference', translatable: true } as unknown as SchemaField,
          { name: 'related', kind: 'references', translatable: true } as unknown as SchemaField,
          { name: 'hero', kind: 'schema', schemas: ['Ghost'], translatable: true } as unknown as SchemaField,
          { name: 'blocks', kind: 'schemas', schemas: ['Ghost'], translatable: true } as unknown as SchemaField,
          { name: 'title', kind: 'text', translatable: true },
        ],
      },
    ]);
    const file = files.get('lone.ts')!;
    expect(file).toContain(`defineField({ name: 'author', kind: 'reference' })`);
    expect(file).toContain(`defineField({ name: 'related', kind: 'references' })`);
    expect(file).toContain(`defineField({ name: 'hero', kind: 'schema', schemas: ['Ghost'] })`);
    expect(file).toContain(`defineField({ name: 'blocks', kind: 'schemas', schemas: ['Ghost'] })`);
    expect(file).toContain(`defineField({ name: 'title', kind: 'text', translatable: true })`);
  });

  it('emits an empty schemas list for a schema/schemas field the server holds without one', () => {
    const files = emitSchemaFiles([
      {
        id: 'Lone',
        type: 'node',
        fields: [
          { name: 'hero', kind: 'schema' },
          { name: 'blocks', kind: 'schemas' },
        ],
      },
    ]);
    expect(files.get('lone.ts')).toContain(`defineField({ name: 'hero', kind: 'schema', schemas: [] })`);
    expect(files.get('lone.ts')).toContain(`defineField({ name: 'blocks', kind: 'schemas', schemas: [] })`);
  });

  it('index.ts exports a defineConfig with every schema', () => {
    const index = emitSchemaFiles(schemas).get('index.ts')!;
    expect(index).toContain(`import { defineConfig } from '@localess/schema';`);
    expect(index).toContain('export const config = defineConfig({');
    expect(index).toContain('schemas: [ButtonType, Button, Page]');
  });

  it('is deterministic', () => {
    const a = emitSchemaFiles(schemas);
    const b = emitSchemaFiles(schemas);
    expect([...a.entries()]).toEqual([...b.entries()]);
  });

  it('emits required fields without a required:false counterpart and preserves other props', () => {
    const files = emitSchemaFiles(schemas);
    const button = files.get('button.ts')!;
    expect(button).toContain('required: true');
    expect(button).toContain('maxLength: 50');
  });

  const cyclic: SchemaExport[] = [
    {
      id: 'MenuItem',
      type: 'node',
      fields: [
        { name: 'label', kind: 'text' },
        { name: 'children', kind: 'schemas', schemas: ['MenuItem'] },
      ],
    },
    { id: 'Tabs', type: 'node', fields: [{ name: 'panels', kind: 'schemas', schemas: ['Panel'] }] },
    { id: 'Panel', type: 'node', fields: [{ name: 'nested', kind: 'schemas', schemas: ['Tabs', 'MenuItem'] }] },
    { id: 'Page', type: 'root', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['Tabs'] }] },
  ];

  it('keeps a self-reference as an id string, without importing the file itself', () => {
    const menuItem = emitSchemaFiles(cyclic).get('menu-item.ts')!;
    expect(menuItem).toContain(`schemas: ['MenuItem']`);
    expect(menuItem).not.toContain(`from './menu-item'`);
  });

  it('keeps references inside a cycle as id strings, and the rest by value', () => {
    const files = emitSchemaFiles(cyclic);
    const tabs = files.get('tabs.ts')!;
    expect(tabs).toContain(`schemas: ['Panel']`);
    expect(tabs).not.toContain(`from './panel'`);
    const panel = files.get('panel.ts')!;
    expect(panel).toContain(`schemas: ['Tabs', MenuItem]`);
    expect(panel).toContain(`import { MenuItem } from './menu-item';`);
    expect(panel).not.toContain(`from './tabs'`);
    const page = files.get('page.ts')!;
    expect(page).toContain('schemas: [Tabs]');
    expect(page).toContain(`import { Tabs } from './tabs';`);
  });

  it('emits cyclic schemas as files that load and round-trip', async () => {
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { loadSchemaConfig } = await import('../loader');
    const { toSchemaExport } = await import('../../../schema-lib');
    const { stableStringify } = await import('../diff-schemas');

    const dir = mkdtempSync(join(process.cwd(), '.tmp-pull-cycle-'));
    try {
      for (const [name, content] of emitSchemaFiles(cyclic)) writeFileSync(join(dir, name), content);
      const config = await loadSchemaConfig(join(dir, 'index.ts'));
      const sortById = (arr: SchemaExport[]) => [...arr].sort((a, b) => a.id.localeCompare(b.id));
      expect(stableStringify(sortById(toSchemaExport(config)))).toEqual(stableStringify(sortById(cyclic)));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  const clashing: SchemaExport[] = [
    {
      id: 'Page',
      type: 'root',
      fields: [
        { name: 'kind', kind: 'option', source: 'button' },
        { name: 'hero', kind: 'schema', schemas: ['heroBanner'] },
        { name: 'more', kind: 'schemas', schemas: ['HeroBanner', 'Index'] },
      ],
    },
    { id: 'button', type: 'enum', values: [{ name: 'Primary', value: 'primary' }] },
    { id: 'Button', type: 'node', fields: [{ name: 'label', kind: 'text' }] },
    { id: 'heroBanner', type: 'node', fields: [{ name: 'title', kind: 'text' }] },
    { id: 'HeroBanner', type: 'node', fields: [{ name: 'heading', kind: 'text' }] },
    { id: 'Index', type: 'node', fields: [{ name: 'entry', kind: 'text' }] },
  ] as SchemaExport[];

  it('gives each schema a file of its own when ids differ only in case or humps, and keeps index.ts for the config', () => {
    const files = emitSchemaFiles(clashing);
    expect([...files.keys()].sort()).toEqual([
      'button-2.ts',
      'button.ts',
      'hero-banner-2.ts',
      'hero-banner.ts',
      'index-2.ts',
      'index.ts',
      'page.ts',
    ]);
    expect(files.get('button.ts')).toContain('export const Button = defineSchema(');
    expect(files.get('button-2.ts')).toContain(`export const Button2 = defineEnum({\n  id: 'button',`);
    expect(files.get('hero-banner-2.ts')).toContain(`export const HeroBanner2 = defineSchema({\n  id: 'heroBanner',`);
    expect(files.get('index-2.ts')).toContain('export const Index = defineSchema(');
    expect(files.get('index.ts')).toContain('export const config = defineConfig(');
    expect(files.get('index.ts')).toContain(`import { Index } from './index-2';`);
    const page = files.get('page.ts')!;
    expect(page).toContain(`import { Button2 } from './button-2';`);
    expect(page).toContain(`import { HeroBanner2 } from './hero-banner-2';`);
    expect(page).toContain(`import { HeroBanner } from './hero-banner';`);
    expect(page).toContain(`import { Index } from './index-2';`);
  });

  it('emits schemas whose ids clash as file names as files that load and round-trip', async () => {
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { loadSchemaConfig } = await import('../loader');
    const { toSchemaExport } = await import('../../../schema-lib');
    const { stableStringify } = await import('../diff-schemas');

    const dir = mkdtempSync(join(process.cwd(), '.tmp-pull-clash-'));
    try {
      for (const [name, content] of emitSchemaFiles(clashing)) writeFileSync(join(dir, name), content);
      const config = await loadSchemaConfig(join(dir, 'index.ts'));
      const sortById = (arr: SchemaExport[]) => [...arr].sort((a, b) => (a.id < b.id ? -1 : 1));
      expect(stableStringify(sortById(toSchemaExport(config)))).toEqual(stableStringify(sortById(clashing)));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  const unusualIds: SchemaExport[] = [
    {
      id: 'Page',
      type: 'root',
      fields: [
        { name: 'hero', kind: 'schema', schemas: ['hero-banner'] },
        { name: 'posts', kind: 'schemas', schemas: ['blog.post', 'heroBanner', 'class', 'my_schema'] },
        { name: 'look', kind: 'option', source: 'config' },
      ],
    },
    { id: 'hero-banner', type: 'node', fields: [{ name: 'title', kind: 'text' }] },
    { id: 'heroBanner', type: 'node', fields: [{ name: 'heading', kind: 'text' }] },
    { id: 'blog.post', type: 'node', fields: [{ name: 'body', kind: 'text' }] },
    { id: 'class', type: 'node', fields: [{ name: 'name', kind: 'text' }] },
    { id: 'my_schema', type: 'node', fields: [{ name: 'note', kind: 'text' }] },
    { id: 'config', type: 'enum', values: [{ name: 'Dark', value: 'dark' }] },
  ] as SchemaExport[];

  it('names each const as Localess names its types (hero-banner exports HeroBanner), keeping the id', () => {
    const files = emitSchemaFiles(unusualIds);
    expect([...files.keys()].sort()).toEqual([
      'blog-post.ts',
      'class.ts',
      'config.ts',
      'hero-banner-2.ts',
      'hero-banner.ts',
      'index.ts',
      'my-schema.ts',
      'page.ts',
    ]);
    expect(files.get('hero-banner.ts')).toContain(`export const HeroBanner = defineSchema({\n  id: 'hero-banner',`);
    expect(files.get('hero-banner-2.ts')).toContain(`export const HeroBanner2 = defineSchema({\n  id: 'heroBanner',`);
    expect(files.get('blog-post.ts')).toContain(`export const BlogPost = defineSchema({\n  id: 'blog.post',`);
    expect(files.get('class.ts')).toContain(`export const Class = defineSchema({\n  id: 'class',`);
    expect(files.get('my-schema.ts')).toContain(`export const MySchema = defineSchema({\n  id: 'my_schema',`);
    expect(files.get('config.ts')).toContain(`export const Config = defineEnum({\n  id: 'config',`);
    const page = files.get('page.ts')!;
    expect(page).toContain(`import { HeroBanner } from './hero-banner';`);
    expect(page).toContain(`import { Config } from './config';`);
    expect(page).toContain(`schemas: [HeroBanner]`);
    expect(page).toContain(`schemas: [BlogPost, HeroBanner2, Class, MySchema]`);
    expect(page).toContain(`source: Config`);
    expect(files.get('index.ts')).toContain(`schemas: [Page, HeroBanner, HeroBanner2, BlogPost, Class, MySchema, Config]`);
  });

  it('emits schemas with such ids as files that load and round-trip', async () => {
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { loadSchemaConfig } = await import('../loader');
    const { toSchemaExport } = await import('../../../schema-lib');
    const { stableStringify } = await import('../diff-schemas');

    const dir = mkdtempSync(join(process.cwd(), '.tmp-pull-ids-'));
    try {
      for (const [name, content] of emitSchemaFiles(unusualIds)) writeFileSync(join(dir, name), content);
      const config = await loadSchemaConfig(join(dir, 'index.ts'));
      const sortById = (arr: SchemaExport[]) => [...arr].sort((a, b) => (a.id < b.id ? -1 : 1));
      expect(stableStringify(sortById(toSchemaExport(config)))).toEqual(stableStringify(sortById(unusualIds)));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('round-trips: emitted files re-export the same SchemaExport[] (via loadSchemaConfig + toSchemaExport)', async () => {
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { loadSchemaConfig } = await import('../loader');
    const { toSchemaExport } = await import('../../../schema-lib');
    const { stableStringify } = await import('../diff-schemas');

    // Created inside the package (not the OS tmpdir) so bare specifiers like '@localess/schema'
    // resolve via this package's own node_modules when jiti loads the generated index.ts.
    const dir = mkdtempSync(join(process.cwd(), '.tmp-pull-roundtrip-'));
    try {
      const files = emitSchemaFiles(schemas);
      for (const [name, content] of files) {
        writeFileSync(join(dir, name), content);
      }
      const config = await loadSchemaConfig(join(dir, 'index.ts'));
      const roundTripped = toSchemaExport(config);
      const sortById = (arr: SchemaExport[]) => [...arr].sort((a, b) => a.id.localeCompare(b.id));
      expect(stableStringify(sortById(roundTripped))).toEqual(stableStringify(sortById(schemas)));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// Localess allows newlines in a description (up to 250 characters), and an import keeps any enum value: each string
// must reach the file as a literal that parses back to the same text.
describe('emitSchemaFiles – strings that need escaping', () => {
  const tricky: SchemaExport[] = [
    {
      id: 'Page',
      type: 'root',
      displayName: 'It\'s a "page"',
      description: 'First line\nsecond line\r\nthird \\ line with */ and a \u2028 separator',
      fields: [
        { name: 'title', kind: 'text', description: "Shown as the tab's title\nand in search results" },
        { name: 'mood', kind: 'option', source: 'mood' },
      ],
    },
    {
      id: 'mood',
      type: 'enum',
      values: [
        { name: "It's fine", value: "it's" },
        { name: 'Back\\slash', value: 'a\\b' },
        { name: 'Two\nlines', value: 'x\ny' },
      ],
    },
  ] as SchemaExport[];

  it('writes files that load and round-trip every string', async () => {
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { loadSchemaConfig } = await import('../loader');
    const { toSchemaExport } = await import('../../../schema-lib');
    const { stableStringify } = await import('../diff-schemas');

    const dir = mkdtempSync(join(process.cwd(), '.tmp-pull-escape-'));
    try {
      for (const [name, content] of emitSchemaFiles(tricky)) writeFileSync(join(dir, name), content);
      const config = await loadSchemaConfig(join(dir, 'index.ts'));
      const sortById = (arr: SchemaExport[]) => [...arr].sort((a, b) => (a.id < b.id ? -1 : 1));
      expect(stableStringify(sortById(toSchemaExport(config)))).toEqual(stableStringify(sortById(tricky)));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps each string literal on one line', () => {
    const page = emitSchemaFiles(tricky).get('page.ts')!;
    expect(page).toContain(`description: 'First line\\nsecond line\\r\\nthird \\\\ line with */ and a \\u2028 separator',`);
  });
});
