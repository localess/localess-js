import { resolve } from 'node:path';

import type { SchemaExport } from '@localess/model';
import { describe, expect, it, vi } from 'vitest';

import { RESERVED_SCHEMA_NAMES } from '../../../schema-lib';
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
// generateTypes – preamble & ContentData
// ---------------------------------------------------------------------------

describe('generateTypes – preamble', () => {
  it('emits preamble with built-in types for empty schemas', () => {
    const result = generateTypes([]);
    expect(result).toContain('export type ContentAsset');
    expect(result).toContain('export type ContentLink');
    expect(result).toContain('export type ContentReference');
    expect(result).toContain('export type ContentRichText');
  });

  it('applies prefix to all preamble types', () => {
    const result = generateTypes([], 'LL');
    expect(result).toContain('export type LLContentAsset');
    expect(result).toContain('export type LLContentLink');
    expect(result).toContain('export type LLContentReference');
    expect(result).toContain('export type LLContentRichText');
    expect(result).not.toContain('export type ContentAsset');
  });

  it('emits ContentData = unknown when there are no schemas', () => {
    const result = generateTypes([]);
    expect(result).toContain('export type ContentData = unknown;');
  });

  it('emits ContentData = unknown when all schemas are node type', () => {
    const schemas: SchemaExport[] = [{ id: 'teaser', type: 'node', fields: [] }];
    const result = generateTypes(schemas);
    expect(result).toContain('export type ContentData = unknown;');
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

  it('applies prefix to enum type name', () => {
    const schemas: SchemaExport[] = [{ id: 'status', type: 'enum', values: [{ name: 'Active', value: 'active' }] }];
    const result = generateTypes(schemas, 'LL');
    expect(result).toContain("export type LLStatus = 'active';");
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

  it('adds root type to ContentData union', () => {
    const schemas: SchemaExport[] = [{ id: 'page', type: 'root', fields: [] }];
    const result = generateTypes(schemas);
    expect(result).toContain('export type ContentData = Page;');
  });

  it('joins multiple root types in ContentData union', () => {
    const schemas: SchemaExport[] = [
      { id: 'page', type: 'root', fields: [] },
      { id: 'article', type: 'root', fields: [] },
    ];
    const result = generateTypes(schemas);
    expect(result).toContain('export type ContentData = Page | Article;');
  });

  it('does not add node type to ContentData union', () => {
    const schemas: SchemaExport[] = [{ id: 'teaser', type: 'node', fields: [] }];
    const result = generateTypes(schemas);
    // Interface is still generated, but ContentData must not reference it
    expect(result).toContain('export type Teaser = {');
    expect(result).toContain('export type ContentData = unknown;');
    expect(result).not.toContain('ContentData = Teaser');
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
    ['richtext', 'ContentRichText'],
    ['link', 'ContentLink'],
    ['asset', 'ContentAsset'],
    ['assets', 'ContentAsset[]'],
    ['reference', 'ContentReference'],
    ['references', 'ContentReference[]'],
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

// ---------------------------------------------------------------------------
// generateTypes – prefix propagation through field types
// ---------------------------------------------------------------------------

describe('generateTypes – prefix in field types', () => {
  it('applies prefix to referenced preamble types in fields', () => {
    const schemas: SchemaExport[] = [
      {
        id: 'comp',
        type: 'node',
        fields: [
          { name: 'body', kind: 'richtext' },
          { name: 'image', kind: 'asset' },
          { name: 'link', kind: 'link' },
          { name: 'ref', kind: 'reference' },
        ],
      },
    ];
    const result = generateTypes(schemas, 'LL');
    expect(result).toContain('  body?: LLContentRichText;');
    expect(result).toContain('  image?: LLContentAsset;');
    expect(result).toContain('  link?: LLContentLink;');
    expect(result).toContain('  ref?: LLContentReference;');
  });

  it('applies prefix to schema/schemas referenced type names', () => {
    const schemas: SchemaExport[] = [
      {
        id: 'comp',
        type: 'node',
        fields: [
          { name: 'hero', kind: 'schema', schemas: ['hero-section'] },
          { name: 'items', kind: 'schemas', schemas: ['card', 'teaser'] },
        ],
      },
    ];
    const result = generateTypes(schemas, 'LL');
    expect(result).toContain('  hero?: LLHeroSection;');
    expect(result).toContain('  items?: (LLCard | LLTeaser)[];');
  });

  it('applies prefix to option/options referenced type names', () => {
    const schemas: SchemaExport[] = [
      {
        id: 'comp',
        type: 'node',
        fields: [
          { name: 'color', kind: 'option', source: 'brand-color' },
          { name: 'tags', kind: 'options', source: 'tag-type' },
        ],
      },
    ];
    const result = generateTypes(schemas, 'LL');
    expect(result).toContain('  color?: LLBrandColor;');
    expect(result).toContain('  tags?: LLTagType[];');
  });
});

describe('generateTypes – type names', () => {
  it('names every id as Localess names its types, a clash or a preamble name getting 2, 3, … in id order', () => {
    const schemas: SchemaExport[] = [
      { id: 'Page', type: 'root', fields: [{ name: 'body', kind: 'schemas', schemas: ['hero-banner', 'HeroBanner'] }] },
      { id: 'hero-banner', type: 'node', fields: [{ name: 'title', kind: 'text' }] },
      { id: 'HeroBanner', type: 'node', fields: [{ name: 'heading', kind: 'text' }] },
      { id: 'content-data', type: 'node', fields: [] },
      { id: 'blog.post', type: 'enum', values: [{ name: 'A', value: 'a' }] },
    ];
    const result = generateTypes(schemas);
    expect(result).toContain(
      `export type HeroBanner = {\n  /** Unique identifier of a component in a content. */\n  _id: string;\n  /** Unique identifier for the Schema object. */\n  _schema: 'HeroBanner';`
    );
    expect(result).toContain(`export type HeroBanner2 = {`);
    expect(result).toContain(`  _schema: 'hero-banner';`);
    expect(result).toContain(`export type ContentData2 = {`);
    expect(result).toContain(`export type BlogPost = 'a';`);
    expect(result).toContain('  body?: (HeroBanner2 | HeroBanner)[];');
    expect(result).toContain('export type ContentData = Page;');
  });

  it('gives 2 to an id whose type name is reserved, though the file declares no type of that name', () => {
    const schemas: SchemaExport[] = [
      { id: 'assets', type: 'node', fields: [] },
      { id: 'content', type: 'node', fields: [] },
    ];
    const result = generateTypes(schemas);
    expect(result).toContain('export type Assets2 = {');
    expect(result).toContain('export type Content2 = {');
    expect(result).not.toMatch(/^export type (Assets|Content) =/m);
  });

  it('reserves every type the preamble declares', () => {
    const declared = [...generateTypes([]).matchAll(/^export type (\w+)/gm)].map(m => m[1]);
    expect(declared).toEqual(['ContentAsset', 'ContentLink', 'ContentReference', 'ContentRichTextMark', 'ContentRichText', 'ContentData']);
    expect(declared.filter(name => !RESERVED_SCHEMA_NAMES.includes(name))).toEqual([]);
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
  // A generated `body?: ContentRichText` goes to the SDK's rich text renderers, typed with the model's: the two must fit.
  it('declares each helper type assignable both ways to the model type of the same name', async () => {
    const names = ['ContentAsset', 'ContentLink', 'ContentReference', 'ContentRichText', 'ContentRichTextMark'];
    const errors = await compileErrors({
      'localess.d.ts': generateTypes([]),
      'check.ts': [
        `import type * as Model from '@localess/model';`,
        `import type * as Generated from './localess';`,
        ...ASSERT_HELPERS,
        ...names.map(name => `export type ${name}Fits = Assert<Same<Generated.${name}, Model.${name}>>;`),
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
    const names = ['Page', 'Hero', 'ContentAsset', 'ContentLink', 'ContentReference', 'ContentRichText', 'ContentRichTextMark'];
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
