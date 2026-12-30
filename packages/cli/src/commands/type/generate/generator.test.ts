import { resolve } from 'node:path';

import type { SchemaExport } from '@localess/model';
import { describe, expect, it, vi } from 'vitest';

import { toPascalCase } from '../../../type-names';
import { generateTypes } from './generator';

// ---------------------------------------------------------------------------
// toPascalCase
// ---------------------------------------------------------------------------

describe('toPascalCase', () => {
  it('converts hyphenated string', () => {
    expect(toPascalCase('hero-section')).toBe('HeroSection');
  });

  it('converts underscored string', () => {
    expect(toPascalCase('hero_section')).toBe('HeroSection');
  });

  it('converts dotted string', () => {
    expect(toPascalCase('blog.post')).toBe('BlogPost');
  });

  it('converts space-separated string', () => {
    expect(toPascalCase('hero section')).toBe('HeroSection');
  });

  it('uppercases single lowercase word', () => {
    expect(toPascalCase('page')).toBe('Page');
  });

  it('leaves already PascalCase string unchanged', () => {
    expect(toPascalCase('MyComponent')).toBe('MyComponent');
  });

  it('handles mixed delimiters', () => {
    expect(toPascalCase('nav-menu_item')).toBe('NavMenuItem');
  });
});

// ---------------------------------------------------------------------------
// generateTypes – preamble & LocalessContentData
// ---------------------------------------------------------------------------

describe('generateTypes – preamble', () => {
  it('emits preamble with built-in types for empty schemas', () => {
    const result = generateTypes([]);
    expect(result).toContain('export type LocalessContentAsset');
    expect(result).toContain('export type LocalessContentLink');
    expect(result).toContain('export type LocalessContentReference');
    expect(result).toContain('export type LocalessContentRichText');
  });

  it('emits LocalessContentData = unknown when there are no schemas', () => {
    const result = generateTypes([]);
    expect(result).toContain('export type LocalessContentData = unknown;');
  });

  it('emits LocalessContentData = unknown when all schemas are node type', () => {
    const schemas: SchemaExport[] = [{ id: 'teaser', type: 'node', fields: [] }];
    const result = generateTypes(schemas);
    expect(result).toContain('export type LocalessContentData = unknown;');
  });
});

// ---------------------------------------------------------------------------
// generateTypes – `enum` schemas
// ---------------------------------------------------------------------------

describe('generateTypes – enum schema', () => {
  it('generates a union type from enum values', () => {
    const schemas: SchemaExport[] = [
      {
        id: 'color',
        type: 'enum',
        values: [
          { name: 'Red', value: 'red' },
          { name: 'Blue', value: 'blue' },
        ],
      },
    ];
    const result = generateTypes(schemas);
    expect(result).toContain("export type Color = 'red' | 'blue';");
  });

  it('generates string fallback for enum with no values', () => {
    const schemas: SchemaExport[] = [{ id: 'color', type: 'enum', values: [] }];
    const result = generateTypes(schemas);
    expect(result).toContain('export type Color = string;');
  });

  it('generates string fallback for enum with undefined values', () => {
    const schemas: SchemaExport[] = [{ id: 'color', type: 'enum' }];
    const result = generateTypes(schemas);
    expect(result).toContain('export type Color = string;');
  });

  it('includes JSDoc when enum has a description', () => {
    const schemas: SchemaExport[] = [{ id: 'color', type: 'enum', description: 'Brand colours', values: [{ name: 'Red', value: 'red' }] }];
    const result = generateTypes(schemas);
    expect(result).toContain('* Brand colours');
    expect(result).toContain("export type Color = 'red';");
  });
});

// ---------------------------------------------------------------------------
// generateTypes – component schemas (`root` / `node`)
// ---------------------------------------------------------------------------

describe('generateTypes – component schema', () => {
  it('generates a type for a root component', () => {
    const schemas: SchemaExport[] = [{ id: 'page', type: 'root', fields: [] }];
    const result = generateTypes(schemas);
    expect(result).toContain('export type Page = {');
    expect(result).toContain("  _schema: 'page';");
    expect(result).toContain('  _id: string;');
  });

  it('adds root type to LocalessContentData union', () => {
    const schemas: SchemaExport[] = [{ id: 'page', type: 'root', fields: [] }];
    const result = generateTypes(schemas);
    expect(result).toContain('export type LocalessContentData = Page;');
  });

  it('joins multiple root types in LocalessContentData union', () => {
    const schemas: SchemaExport[] = [
      { id: 'page', type: 'root', fields: [] },
      { id: 'article', type: 'root', fields: [] },
    ];
    const result = generateTypes(schemas);
    expect(result).toContain('export type LocalessContentData = Page | Article;');
  });

  it('does not add node type to LocalessContentData union', () => {
    const schemas: SchemaExport[] = [{ id: 'teaser', type: 'node', fields: [] }];
    const result = generateTypes(schemas);
    // Interface is still generated, but LocalessContentData must not reference it
    expect(result).toContain('export type Teaser = {');
    expect(result).toContain('export type LocalessContentData = unknown;');
    expect(result).not.toContain('LocalessContentData = Teaser');
  });

  it('includes JSDoc when component has a description', () => {
    const schemas: SchemaExport[] = [{ id: 'page', type: 'root', description: 'A full page', fields: [] }];
    const result = generateTypes(schemas);
    expect(result).toContain('* A full page');
  });

  it('generates a type with no custom fields (only _id and _schema)', () => {
    const schemas: SchemaExport[] = [{ id: 'empty', type: 'node' }];
    const result = generateTypes(schemas);
    expect(result).toContain('export type Empty = {');
    expect(result).toContain('  _id: string;');
    expect(result).toContain("  _schema: 'empty';");
  });
});

// ---------------------------------------------------------------------------
// generateTypes – field sorting
// ---------------------------------------------------------------------------

describe('generateTypes – field sorting', () => {
  it('sorts fields alphabetically by name', () => {
    const schemas: SchemaExport[] = [
      {
        id: 'card',
        type: 'node',
        fields: [
          { name: 'zebra', kind: 'text' },
          { name: 'alpha', kind: 'text' },
          { name: 'middle', kind: 'text' },
        ],
      },
    ];
    const result = generateTypes(schemas);
    const alphaPos = result.indexOf('  alpha?:');
    const middlePos = result.indexOf('  middle?:');
    const zebraPos = result.indexOf('  zebra?:');
    expect(alphaPos).toBeLessThan(middlePos);
    expect(middlePos).toBeLessThan(zebraPos);
  });

  it('sorts by code unit, so case and _ order the same everywhere', () => {
    const schemas: SchemaExport[] = [
      {
        id: 'card',
        type: 'node',
        fields: ['ab', 'aa', 'a_b', 'aB'].map(name => ({ name, kind: 'text' as const })),
      },
    ];
    const result = generateTypes(schemas);
    const order = ['aB', 'a_b', 'aa', 'ab'].map(name => result.indexOf(`  ${name}?:`));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('gives the same order whatever the machine locale', () => {
    const schemas: SchemaExport[] = [
      {
        id: 'card',
        type: 'node',
        fields: ['zone', 'year', 'image', 'body', 'aaTitle'].map(name => ({ name, kind: 'text' as const })),
      },
    ];
    const expected = generateTypes(schemas);
    // Danish sorts "aa" as å, after z; a default-locale localeCompare would move aaTitle last.
    const danish = new Intl.Collator('da');
    const spy = vi.spyOn(String.prototype, 'localeCompare').mockImplementation(function (this: string, that: string) {
      return danish.compare(this, that);
    });
    try {
      expect(generateTypes(schemas)).toBe(expected);
      expect(expected.indexOf('  aaTitle?:')).toBeLessThan(expected.indexOf('  body?:'));
    } finally {
      spy.mockRestore();
    }
  });

  it('keeps _id and _schema before sorted fields', () => {
    const schemas: SchemaExport[] = [{ id: 'card', type: 'node', fields: [{ name: 'aaa', kind: 'text' }] }];
    const result = generateTypes(schemas);
    const idPos = result.indexOf('  _id:');
    const schemaPos = result.indexOf('  _schema:');
    const fieldPos = result.indexOf('  aaa?:');
    expect(idPos).toBeLessThan(schemaPos);
    expect(schemaPos).toBeLessThan(fieldPos);
  });
});

// ---------------------------------------------------------------------------
// generateTypes – field optionality and descriptions
// ---------------------------------------------------------------------------

describe('generateTypes – field optionality', () => {
  it('emits required field without ?', () => {
    const schemas: SchemaExport[] = [{ id: 'card', type: 'node', fields: [{ name: 'title', kind: 'text', required: true }] }];
    const result = generateTypes(schemas);
    expect(result).toContain('  title: string;');
    expect(result).not.toContain('  title?: string;');
  });

  it('emits a deprecated field as optional, with its message', () => {
    const fields = [
      { name: 'teaser', kind: 'text', required: true, description: 'The intro', deprecated: true, deprecatedDescription: 'Use lead' },
      { name: 'wide', kind: 'boolean', deprecated: true },
      { name: 'zoom', kind: 'number', required: true, deprecated: false },
    ] as const;
    const result = generateTypes([{ id: 'card', type: 'node', fields: [...fields] }]);
    expect(result).toContain('  /**\n   * The intro\n   * @deprecated Use lead\n   */\n  teaser?: string;');
    expect(result).toContain('  /** @deprecated */\n  wide?: boolean;');
    expect(result).toContain('  zoom: number;');
  });

  it('says on a type which schema, enum and enum value is deprecated', () => {
    const result = generateTypes([
      { id: 'banner', type: 'node', description: 'A sale', deprecated: true, deprecatedDescription: 'Use card' },
      { id: 'old', type: 'enum', deprecated: true, values: [{ name: 'Red', value: 'red' }] },
      {
        id: 'colors',
        type: 'enum',
        values: [
          { name: 'Red', value: 'red', deprecated: true, deprecatedDescription: 'Use navy' },
          { name: 'Pink', value: 'pink', deprecated: true },
          { name: 'Navy', value: 'navy' },
        ],
      },
    ]);
    expect(result).toContain('/**\n * A sale\n * @deprecated Use card\n */\nexport type Banner = {');
    expect(result).toContain('/**\n * @deprecated\n */\nexport type Old = ');
    expect(result).toContain('/**\n * Deprecated value `red`: Use navy\n * Deprecated value `pink`\n */\nexport type Colors = ');
  });

  it('emits a field as optional while all it could be filled with is deprecated', () => {
    const generate = (deprecated: boolean) =>
      generateTypes([
        {
          id: 'page',
          type: 'root',
          fields: [
            { name: 'color', kind: 'option', source: 'colors', required: true },
            { name: 'body', kind: 'schemas', schemas: ['banner', 'card'], required: true },
          ],
        },
        {
          id: 'colors',
          type: 'enum',
          values: [
            { name: 'Red', value: 'red', deprecated: true },
            { name: 'Blue', value: 'blue', deprecated },
          ],
        },
        { id: 'banner', type: 'node', deprecated: true },
        { id: 'card', type: 'node', deprecated },
      ]);
    expect(generate(false)).toContain('  body: (Banner | Card)[];\n  color: Colors;');
    expect(generate(true)).toContain('  body?: (Banner | Card)[];\n  color?: Colors;');
  });

  it('emits optional field with ?', () => {
    const schemas: SchemaExport[] = [{ id: 'card', type: 'node', fields: [{ name: 'subtitle', kind: 'text', required: false }] }];
    const result = generateTypes(schemas);
    expect(result).toContain('  subtitle?: string;');
  });

  it('emits JSDoc comment for field with description', () => {
    const schemas: SchemaExport[] = [{ id: 'card', type: 'node', fields: [{ name: 'title', kind: 'text', description: 'Card heading' }] }];
    const result = generateTypes(schemas);
    expect(result).toContain('  /** Card heading */');
  });
});

// ---------------------------------------------------------------------------
// generateTypes – field kind to TypeScript type mapping
// ---------------------------------------------------------------------------

describe('generateTypes – field kind mapping', () => {
  it.each([
    ['text', 'string'],
    ['textarea', 'string'],
    ['markdown', 'string'],
    ['color', 'string'],
    ['date', 'string'],
    ['datetime', 'string'],
    ['number', 'number'],
    ['boolean', 'boolean'],
    ['richtext', 'LocalessContentRichText'],
    ['link', 'LocalessContentLink'],
    ['asset', 'LocalessContentAsset'],
    ['assets', 'LocalessContentAsset[]'],
    ['reference', 'LocalessContentReference'],
    ['references', 'LocalessContentReference[]'],
  ] as const)('maps %s to %s', (kind, expectedType) => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'field', kind } as never] }];
    expect(generateTypes(schemas)).toContain(`  field?: ${expectedType};`);
  });

  it('maps option with source to referenced type', () => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'color', kind: 'option', source: 'brand-color' }] }];
    expect(generateTypes(schemas)).toContain('  color?: BrandColor;');
  });

  it('maps option without source to string', () => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'color', kind: 'option', source: '' }] }];
    expect(generateTypes(schemas)).toContain('  color?: string;');
  });

  it('maps options with source to referenced type array', () => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'tags', kind: 'options', source: 'tag-type' }] }];
    expect(generateTypes(schemas)).toContain('  tags?: TagType[];');
  });

  it('maps options without source to string[]', () => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'tags', kind: 'options', source: '' }] }];
    expect(generateTypes(schemas)).toContain('  tags?: string[];');
  });

  it('maps schema with single ref to direct type', () => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'hero', kind: 'schema', schemas: ['hero-section'] }] }];
    expect(generateTypes(schemas)).toContain('  hero?: HeroSection;');
  });

  it('maps schema with multiple refs to union type', () => {
    const schemas: SchemaExport[] = [
      { id: 'comp', type: 'node', fields: [{ name: 'block', kind: 'schema', schemas: ['hero-section', 'teaser'] }] },
    ];
    expect(generateTypes(schemas)).toContain('  block?: HeroSection | Teaser;');
  });

  it('maps schema with no refs to any block, as @localess/schema infers it', () => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'block', kind: 'schema', schemas: [] }] }];
    expect(generateTypes(schemas)).toContain('  block?: { _id: string; _schema: string };');
  });

  it('maps schemas with single ref to Type[]', () => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'items', kind: 'schemas', schemas: ['card'] }] }];
    expect(generateTypes(schemas)).toContain('  items?: Card[];');
  });

  it('maps schemas with multiple refs to (Type1 | Type2)[]', () => {
    const schemas: SchemaExport[] = [
      { id: 'comp', type: 'node', fields: [{ name: 'items', kind: 'schemas', schemas: ['card', 'teaser'] }] },
    ];
    expect(generateTypes(schemas)).toContain('  items?: (Card | Teaser)[];');
  });

  it('maps schemas with no refs to a list of any block, as @localess/schema infers it', () => {
    const schemas: SchemaExport[] = [{ id: 'comp', type: 'node', fields: [{ name: 'items', kind: 'schemas', schemas: [] }] }];
    expect(generateTypes(schemas)).toContain('  items?: { _id: string; _schema: string }[];');
  });
});

describe('generateTypes – type names', () => {
  it('names every id as Localess names its types, a clash or a preamble name getting 2, 3, … in id order', () => {
    const schemas: SchemaExport[] = [
      { id: 'Page', type: 'root', fields: [{ name: 'body', kind: 'schemas', schemas: ['hero-banner', 'HeroBanner'] }] },
      { id: 'hero-banner', type: 'node', fields: [{ name: 'title', kind: 'text' }] },
      { id: 'HeroBanner', type: 'node', fields: [{ name: 'heading', kind: 'text' }] },
      { id: 'localess-content-data', type: 'node', fields: [] },
      { id: 'blog.post', type: 'enum', values: [{ name: 'A', value: 'a' }] },
    ];
    const result = generateTypes(schemas);
    expect(result).toContain(
      `export type HeroBanner = {\n  /** Unique identifier of a component in a content. */\n  _id: string;\n  /** Unique identifier for the Schema object. */\n  _schema: 'HeroBanner';`
    );
    expect(result).toContain(`export type HeroBanner2 = {`);
    expect(result).toContain(`  _schema: 'hero-banner';`);
    expect(result).toContain(`export type LocalessContentData2 = {`);
    expect(result).toContain(`export type BlogPost = 'a';`);
    expect(result).toContain('  body?: (HeroBanner2 | HeroBanner)[];');
    expect(result).toContain('export type LocalessContentData = Page;');
  });

  it("leaves an id the plain name of a helper type or of TypeScript's own", async () => {
    const ids = ['assets', 'content', 'content-asset', 'content-data', 'links', 'record', 'array'];
    const result = generateTypes([
      ...ids.map((id): SchemaExport => ({ id, type: 'node', fields: [{ name: 'body', kind: 'richtext' }] })),
      { id: 'page', type: 'root', fields: [{ name: 'items', kind: 'schemas', schemas: ids }] },
    ]);
    for (const id of ids) expect(result).toContain(`export type ${toPascalCase(id)} = {`);
    expect(await compileErrors({ 'localess.ts': result, 'check.ts': `export type { Page } from './localess';` })).toEqual([]);
  }, 30_000);

  it('gives 2 to an id that takes the name of any type the file declares', () => {
    const declared = [...generateTypes([]).matchAll(/^export type (\w+)/gm)].map(m => m[1]);
    expect(declared).toHaveLength(6);
    const result = generateTypes(declared.map((id): SchemaExport => ({ id, type: 'node', fields: [] })));
    for (const name of declared) {
      expect(name).toMatch(/^Localess/);
      expect(result).toContain(`export type ${name}2 = {`);
      expect(result.match(new RegExp(`^export type ${name} =`, 'gm'))).toHaveLength(1);
    }
  });
});

// Descriptions may hold newlines and `*/`, and an imported enum value any character: the file must still parse, and
// each enum literal must read back as the stored value.
describe('generateTypes – strings that need escaping', () => {
  const schemas: SchemaExport[] = [
    {
      id: 'Page',
      type: 'root',
      description: 'Closes early */ unless escaped\nand spans lines',
      fields: [
        { name: 'title', kind: 'text', required: true, description: 'One */ two\nthree' },
        { name: 'mood', kind: 'option', source: 'mood' },
      ],
    },
    {
      id: 'mood',
      type: 'enum',
      description: 'Moods */',
      values: [
        { name: "It's fine", value: "it's" },
        { name: 'Back', value: 'a\\b' },
        { name: 'Two', value: 'x\ny' },
      ],
    },
  ];

  it('writes a file that parses, with every member and enum value intact', async () => {
    const ts = (await import('typescript')).default;
    const source = ts.createSourceFile('localess.d.ts', generateTypes(schemas), ts.ScriptTarget.Latest, true);
    const parseErrors = (source as unknown as { parseDiagnostics: { messageText: unknown }[] }).parseDiagnostics;
    expect(parseErrors.map(d => d.messageText)).toEqual([]);

    const page = source.statements.find(
      (s): s is import('typescript').TypeAliasDeclaration => ts.isTypeAliasDeclaration(s) && s.name.text === 'Page'
    )!;
    expect(page).toBeDefined();
    expect(ts.isTypeLiteralNode(page.type)).toBe(true);
    const members = (page.type as import('typescript').TypeLiteralNode).members;
    expect(members.map(m => (m.name as import('typescript').Identifier).text)).toEqual(['_id', '_schema', 'mood', 'title']);

    const mood = source.statements.find(
      (s): s is import('typescript').TypeAliasDeclaration => ts.isTypeAliasDeclaration(s) && s.name.text === 'Mood'
    )!;
    const literals = (mood.type as import('typescript').UnionTypeNode).types.map(
      t => ((t as import('typescript').LiteralTypeNode).literal as import('typescript').StringLiteral).text
    );
    expect(literals).toEqual(["it's", 'a\\b', 'x\ny']);
  });

  it('writes a multi-line description as one JSDoc line each', () => {
    expect(generateTypes(schemas)).toContain('/**\n * Closes early *\\/ unless escaped\n * and spans lines\n */\nexport type Page = {');
    expect(generateTypes(schemas)).toContain('  /**\n   * One *\\/ two\n   * three\n   */\n  title: string;');
  });
});

// ---------------------------------------------------------------------------
// generateTypes – the preamble matches @localess/model
// ---------------------------------------------------------------------------

// Type-checks in-memory files next to this test (so `@localess/model` resolves) and returns their errors.
async function compileErrors(sources: Record<string, string>): Promise<string[]> {
  const ts = (await import('typescript')).default;
  const dir = `${resolve(__dirname).replace(/\\/g, '/')}/__compat__`;
  const files = new Map(Object.entries(sources).map(([name, text]) => [`${dir}/${name}`, text]));
  const options = {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    types: [],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options);
  const { getSourceFile, fileExists, readFile } = host;
  host.getSourceFile = (name, language, ...rest) =>
    files.has(name) ? ts.createSourceFile(name, files.get(name) as string, language) : getSourceFile(name, language, ...rest);
  host.fileExists = name => files.has(name) || fileExists(name);
  host.readFile = name => files.get(name) ?? readFile(name);
  const directoryExists = host.directoryExists?.bind(host);
  host.directoryExists = name => name === dir || (directoryExists?.(name) ?? false);

  const program = ts.createProgram([`${dir}/check.ts`], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .filter(d => d.file && files.has(d.file.fileName))
    .map(d => {
      const message = ts.flattenDiagnosticMessageText(d.messageText, '\n');
      if (!d.file || d.start === undefined) return message;
      const { line } = d.file.getLineAndCharacterOfPosition(d.start);
      return `${d.file.text.split('\n')[line].trim()}: ${message}`;
    });
}

const ASSERT_HELPERS = [
  `type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;`,
  `type Assert<T extends true> = T;`,
];

describe('generateTypes – preamble and @localess/model', () => {
  // A generated `body?: LocalessContentRichText` goes to the SDK's rich text renderers, typed with the model's: the two must fit.
  it('declares each helper type assignable both ways to the model type it is named after', async () => {
    const names = ['ContentAsset', 'ContentLink', 'ContentReference', 'ContentRichText', 'ContentRichTextMark'];
    const errors = await compileErrors({
      'localess.d.ts': generateTypes([]),
      'check.ts': [
        `import type * as Model from '@localess/model';`,
        `import type * as Generated from './localess';`,
        ...ASSERT_HELPERS,
        ...names.map(name => `export type ${name}Fits = Assert<Same<Generated.Localess${name}, Model.${name}>>;`),
      ].join('\n'),
    });
    expect(errors).toEqual([]);
  }, 30_000);

  // As @localess/model's types and @localess/schema's inferred ones are: an interface has no implicit index signature, so
  // a generated `Page` would not fit a `Record<string, unknown>` constraint (props, serializability checks) that the
  // inferred type of the same schema fits.
  it('declares object types, which fit an index signature as inferred types do', async () => {
    const schemas: SchemaExport[] = [
      {
        id: 'page',
        type: 'root',
        fields: [
          { name: 'title', kind: 'text', required: true },
          { name: 'hero', kind: 'schema', schemas: ['hero'] },
        ],
      },
      { id: 'hero', type: 'node', fields: [{ name: 'image', kind: 'asset' }] },
    ];
    const result = generateTypes(schemas);
    expect(result).not.toMatch(/\binterface\b/);
    const names = [
      'Page',
      'Hero',
      'LocalessContentAsset',
      'LocalessContentLink',
      'LocalessContentReference',
      'LocalessContentRichText',
      'LocalessContentRichTextMark',
    ];
    const errors = await compileErrors({
      'localess.d.ts': result,
      'check.ts': [
        `import type * as Generated from './localess';`,
        ...ASSERT_HELPERS,
        ...names.map(name => `export type ${name}Indexable = Assert<Generated.${name} extends Record<string, unknown> ? true : false>;`),
      ].join('\n'),
    });
    expect(errors).toEqual([]);
  }, 30_000);

  it("types a block field that allows no schema as the model's ContentDataSchema", async () => {
    const schemas: SchemaExport[] = [
      {
        id: 'comp',
        type: 'node',
        fields: [
          { name: 'block', kind: 'schema', schemas: [] },
          { name: 'items', kind: 'schemas' },
        ],
      },
    ];
    const errors = await compileErrors({
      'localess.d.ts': generateTypes(schemas),
      'check.ts': [
        `import type * as Model from '@localess/model';`,
        `import type * as Generated from './localess';`,
        ...ASSERT_HELPERS,
        `export type BlockFits = Assert<Same<NonNullable<Generated.Comp['block']>, Model.ContentDataSchema>>;`,
        `export type ItemsFit = Assert<Same<NonNullable<Generated.Comp['items']>, Model.ContentDataSchema[]>>;`,
      ].join('\n'),
    });
    expect(errors).toEqual([]);
  }, 30_000);
});
