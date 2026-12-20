import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { build, type Rolldown } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const DIST = resolve(import.meta.dirname, '../dist/index.mjs');
const MARKER = 'tree-shaking-marker';

// An app that imports its schemas as values but uses them only in types. `verbatimModuleSyntax` keeps those imports,
// as in many app templates, and its package.json does not declare `sideEffects`, as most apps' don't: only the
// annotation on the define* functions lets a bundler drop the schema files.
const FILES: Record<string, string> = {
  'package.json': JSON.stringify({ name: 'app', private: true, type: 'module' }),
  'tsconfig.json': JSON.stringify({
    compilerOptions: { verbatimModuleSyntax: true, strict: true, module: 'ESNext', moduleResolution: 'Bundler' },
  }),
  'schemas/size.ts': `import { defineEnum } from '@localess/schema';
export const Size = defineEnum({ id: 'Size', description: '${MARKER}', values: [{ name: 'Small', value: 'small' }] });
`,
  'schemas/page.ts': `import { defineField, defineSchema } from '@localess/schema';
import { Size } from './size';
export const Page = defineSchema({
  id: 'Page',
  type: 'root',
  fields: [defineField({ name: 'title', kind: 'text', required: true }), defineField({ name: 'size', kind: 'option', source: Size })],
});
`,
  'schemas/index.ts': `import { defineConfig } from '@localess/schema';
import { Page } from './page';
import { Size } from './size';
export const config = defineConfig({ schemas: [Page, Size] });
`,
  'types-only.ts': `import type { InferContent } from '@localess/schema';
import { config } from './schemas';
import { Page } from './schemas/page';
export type PageContent = InferContent<typeof Page, typeof config>;
export const titleOf = (page: PageContent): string => page.title;
`,
  'reads-at-run-time.ts': `import { Size } from './schemas/size';
export const sizes = Size.values.map(it => it.value);
`,
};

describe('a schema file imported only for its types', () => {
  let dir: string;

  async function bundle(entry: string, schemaLibrary = DIST): Promise<string> {
    const result = await build({
      configFile: false,
      root: dir,
      logLevel: 'silent',
      resolve: { alias: { '@localess/schema': schemaLibrary } },
      build: { write: false, minify: false, lib: { entry: join(dir, entry), formats: ['es'], fileName: 'out' } },
    });
    const output = (Array.isArray(result) ? result[0] : result) as Rolldown.RolldownOutput;
    return output.output[0].code;
  }

  beforeAll(() => {
    // Inside the package, so the fixture resolves its own imports as an app's files would.
    dir = mkdtempSync(join(import.meta.dirname, '../.tmp-tree-shaking-'));
    mkdirSync(join(dir, 'schemas'));
    for (const [name, content] of Object.entries(FILES)) writeFileSync(join(dir, name), content);
    const plain = readFileSync(DIST, 'utf8').replaceAll('/* @__NO_SIDE_EFFECTS__ */', '');
    writeFileSync(join(dir, 'without-annotation.mjs'), plain);
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('ships with the define* functions marked free of side effects', () => {
    const code = readFileSync(DIST, 'utf8');
    for (const name of ['defineEnum', 'defineField', 'defineSchema', 'defineConfig']) {
      expect(code, name).toContain(`/* @__NO_SIDE_EFFECTS__ */\nfunction ${name}(`);
    }
  });

  it('leaves the schemas and @localess/schema out of the bundle', async () => {
    const code = await bundle('types-only.ts');
    expect(code).not.toContain(MARKER);
    expect(code).not.toContain('defineSchema');
    expect(code).toContain('titleOf');
  });

  it('would keep them without the annotation, so the annotation is what drops them', async () => {
    const code = await bundle('types-only.ts', join(dir, 'without-annotation.mjs'));
    expect(code).toContain(MARKER);
    expect(code).toContain('function defineSchema');
  });

  it('keeps a definition the app reads at run time', async () => {
    const code = await bundle('reads-at-run-time.ts');
    expect(code).toContain(MARKER);
    expect(code).toContain('function defineEnum');
  });
});
