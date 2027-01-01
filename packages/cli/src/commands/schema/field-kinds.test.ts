import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { SchemaExport, SchemaFieldKind } from '@localess/model';
import ts from 'typescript';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { toSchemaExport, validate } from '../../schema-lib';
import { generateTypes } from '../type/generate/generator';
import { stableStringify } from './diff-schemas';
import { loadSchemaConfig } from './loader';
import { emitSchemaFiles } from './pull/emitter';

/**
 * Every field kind, each with every property its kind takes, required and optional ones mixed; ids that take a type
 * name (`hero-banner`, `blog.post`), a schema listing itself, block fields allowing one and several schemas, and two
 * roots.
 */
const EVERY_KIND: SchemaExport[] = [
  {
    id: 'Size',
    type: 'enum',
    values: [
      { name: 'Small', value: 's' },
      { name: 'Medium', value: 'm' },
    ],
  },
  { id: 'Card', type: 'node', previewField: 'title', fields: [{ name: 'title', kind: 'text', required: true }] },
  {
    id: 'hero-banner',
    type: 'node',
    fields: [
      { name: 'headline', kind: 'textarea', required: true },
      { name: 'cta', kind: 'link' },
    ],
  },
  {
    id: 'tree',
    type: 'node',
    fields: [
      { name: 'label', kind: 'text', required: true },
      { name: 'children', kind: 'schemas', schemas: ['tree'] },
    ],
  },
  { id: 'blog.post', type: 'root', fields: [{ name: 'body', kind: 'markdown', required: true }] },
  {
    id: 'Page',
    type: 'root',
    displayName: 'Page',
    description: 'A page with a field of every kind',
    labels: ['test'],
    previewField: 'textValue',
    fields: [
      {
        name: 'textValue',
        kind: 'text',
        displayName: 'Text',
        translatable: true,
        description: 'A text',
        deprecated: true,
        deprecatedDescription: 'Use textareaValue',
        minLength: 1,
        maxLength: 80,
      },
      { name: 'textareaValue', kind: 'textarea', translatable: true, minLength: 1, maxLength: 500 },
      { name: 'richtextValue', kind: 'richtext', required: true, translatable: true, maxLength: 5000 },
      { name: 'markdownValue', kind: 'markdown', minLength: 1 },
      { name: 'numberValue', kind: 'number', required: true, translatable: true, minValue: -1.5, maxValue: 100 },
      { name: 'colorValue', kind: 'color', translatable: true },
      { name: 'dateValue', kind: 'date', required: true, minDate: '2026-01-01', maxDate: '2026-12-31' },
      { name: 'datetimeValue', kind: 'datetime', translatable: true, minDate: '2026-01-01T09:00' },
      { name: 'booleanValue', kind: 'boolean', required: true },
      { name: 'optionValue', kind: 'option', required: true, translatable: true, source: 'Size' },
      { name: 'optionsValue', kind: 'options', minValues: 1, maxValues: 2, source: 'Size' },
      { name: 'linkValue', kind: 'link', required: true, translatable: true },
      { name: 'referenceValue', kind: 'reference', required: true, path: '/articles' },
      { name: 'referencesValue', kind: 'references', minValues: 1, maxValues: 3, path: '/articles' },
      { name: 'assetValue', kind: 'asset', required: true, translatable: true, fileType: 'image' },
      { name: 'assetsValue', kind: 'assets', maxValues: 5, fileType: 'video' },
      { name: 'schemaValue', kind: 'schema', required: true, schemas: ['Card'] },
      { name: 'schemasValue', kind: 'schemas', minValues: 1, maxValues: 4, schemas: ['Card'] },
      { name: 'unionValue', kind: 'schema', schemas: ['Card', 'hero-banner'] },
      { name: 'unionsValue', kind: 'schemas', required: true, schemas: ['Card', 'hero-banner', 'tree'] },
      { name: 'treeValue', kind: 'schema', schemas: ['tree'] },
    ],
  },
];

// The pulled files and the generated types, checked together: each generated type is identical to the one
// @localess/schema infers from the pulled definitions.
const CHECK = `import type { InferContent, InferContentData, InferEnum } from '@localess/schema';

import type { BlogPost } from './blog-post';
import type { Card } from './card';
import type { HeroBanner } from './hero-banner';
import type { config } from './index';
import type * as Generated from './localess';
import type { Page } from './page';
import type { Size } from './size';
import type { Tree } from './tree';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

export const page: Equal<InferContent<typeof Page, typeof config>, Generated.Page> = true;
export const card: Equal<InferContent<typeof Card, typeof config>, Generated.Card> = true;
export const heroBanner: Equal<InferContent<typeof HeroBanner, typeof config>, Generated.HeroBanner> = true;
export const tree: Equal<InferContent<typeof Tree, typeof config>, Generated.Tree> = true;
export const blogPost: Equal<InferContent<typeof BlogPost, typeof config>, Generated.BlogPost> = true;
export const size: Equal<InferEnum<typeof Size>, Generated.Size> = true;
export const data: Equal<InferContentData<typeof config>, Generated.LocalessContentData> = true;
`;

// A Record, so a field kind added to @localess/model fails to compile here until EVERY_KIND has a field of it.
const FIELD_KINDS: Record<SchemaFieldKind, true> = {
  text: true,
  textarea: true,
  richtext: true,
  markdown: true,
  number: true,
  color: true,
  date: true,
  datetime: true,
  boolean: true,
  option: true,
  options: true,
  link: true,
  reference: true,
  references: true,
  asset: true,
  assets: true,
  schema: true,
  schemas: true,
};

const byId = (schemas: SchemaExport[]) => [...schemas].sort((a, b) => a.id.localeCompare(b.id));

function typeErrorsOf(entry: string): string[] {
  const program = ts.createProgram([entry], {
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  });
  return ts.getPreEmitDiagnostics(program).map(it => {
    const where = it.file
      ? `${it.file.fileName.split(/[\\/]/).pop()}:${it.file.getLineAndCharacterOfPosition(it.start ?? 0).line + 1} `
      : '';
    return where + ts.flattenDiagnosticMessageText(it.messageText, '\n');
  });
}

describe('every field kind, pulled and generated', () => {
  let dir: string;

  beforeAll(() => {
    // Inside the package, so '@localess/schema' resolves through its node_modules.
    dir = mkdtempSync(join(process.cwd(), '.tmp-field-kinds-'));
    for (const [name, content] of emitSchemaFiles(EVERY_KIND)) writeFileSync(join(dir, name), content);
    writeFileSync(join(dir, 'localess.ts'), generateTypes(EVERY_KIND));
    writeFileSync(join(dir, 'check.ts'), CHECK);
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('has a field of every kind', () => {
    const used = new Set(EVERY_KIND.flatMap(schema => (schema.type === 'enum' ? [] : (schema.fields ?? []).map(field => field.kind))));
    expect([...used].sort()).toEqual(Object.keys(FIELD_KINDS).sort());
  });

  it('loads back as the schemas pulled, every property kept', async () => {
    const config = await loadSchemaConfig(join(dir, 'index.ts'));
    expect(stableStringify(byId(toSchemaExport(config)))).toEqual(stableStringify(byId(EVERY_KIND)));
  });

  it('passes validate()', async () => {
    const config = await loadSchemaConfig(join(dir, 'index.ts'));
    expect(validate(config).issues).toEqual([]);
  });

  it('compiles, and type generate gives the types @localess/schema infers', () => {
    expect(typeErrorsOf(join(dir, 'check.ts'))).toEqual([]);
  }, 30_000);
});
