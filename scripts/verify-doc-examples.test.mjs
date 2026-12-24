import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { asModule, checkerOf, exampleOf, examples, namesFrom, withoutBefore } from './verify-doc-examples.mjs';

const page = (...lines) => lines.join('\n');

describe('examples', () => {
  it('reads each code example with its heading, file and Markdown line', () => {
    const text = page(
      '## Setup',
      '',
      '```typescript',
      '// src/main.ts, before the app mounts',
      'start();',
      '```',
      '',
      '```bash',
      'npm i',
      '```'
    );
    assert.deepEqual(examples(text), [
      { file: 'src/main.ts', extension: 'ts', lines: ['// src/main.ts, before the app mounts', 'start();'], line: 4, heading: 'Setup' },
    ]);
  });

  it('reads an indented example of a list', () => {
    const [example] = examples(page('- Item:', '', '  ```ts', '  if (a) {', '    b();', '  }', '  ```'));
    assert.deepEqual(example.lines, ['if (a) {', '  b();', '}']);
  });

  it('takes a heading inside a code example for code', () => {
    const [, second] = examples(page('# Page', '```ts', '# not a heading', '```', '```ts', 'a;', '```'));
    assert.equal(second.heading, 'Page');
  });

  it('splits an example that shows two files', () => {
    const found = examples(page('```ts', '// a.ts', 'one;', '', '// b.ts: the other', 'two;', '```'));
    assert.deepEqual(
      found.map(it => [it.file, it.line, it.lines.filter(Boolean).length]),
      [
        ['a.ts', 2, 2],
        ['b.ts', 5, 2],
      ]
    );
  });

  it('leaves out code from before an upgrade, and an example with nothing else', () => {
    assert.deepEqual(withoutBefore(['// before', 'old();', '', '// after', 'fresh();']), ['', '', '', '// after', 'fresh();']);
    assert.deepEqual(withoutBefore(['old(); // before', 'fresh(); // after']), ['', 'fresh(); // after']);
    assert.deepEqual(examples(page('```ts', '// before: main.ts', 'old();', '```')), []);
  });
});

describe('checkerOf', () => {
  const example = (extension, ...lines) => ({ extension, lines });

  it("takes the page's or package's framework first", () => {
    assert.equal(checkerOf(example('ts', "import { ref } from 'vue';"), 'packages/angular/docs/setup.md'), 'angular');
    assert.equal(checkerOf(example('vue'), 'packages/nuxt/docs/setup.md'), 'nuxt');
    assert.equal(checkerOf(example('vue'), 'packages/vue/docs/nuxt.md'), 'nuxt');
  });

  it('takes the heading, the file type or the imports in the docs of no framework', () => {
    assert.equal(checkerOf({ ...example('ts'), heading: 'Angular' }, 'UPGRADING.md'), 'angular');
    assert.equal(checkerOf({ ...example('ts'), heading: 'Vue (including Nuxt)' }, 'README.md'), 'vue');
    assert.equal(checkerOf(example('svelte'), 'README.md'), 'svelte');
    assert.equal(checkerOf(example('ts', "import { client } from '@localess/astro';"), 'packages/client/README.md'), 'astro');
    assert.equal(checkerOf(example('ts', "import { localessClient } from '@localess/client';"), 'packages/client/README.md'), 'react');
  });
});

describe('exampleOf', () => {
  const client = { file: 'src/lib/localess.ts', line: 10 };
  const other = { file: 'src/lib/localess.ts', line: 50 };
  const importer = { file: 'src/app/page.tsx', line: 30 };

  it('finds the file an import names: the nearest example above, else the first below', () => {
    assert.equal(exampleOf('@/lib/localess', importer, [client, importer, other]), client);
    assert.equal(exampleOf('../lib/localess', importer, [importer, other]), other);
    assert.equal(exampleOf('./other', importer, [client, importer]), undefined);
  });
});

describe('asModule', () => {
  it('keeps a module, and wraps a fragment without adding a line', () => {
    assert.equal(asModule('const a = 1;', 'ts'), 'const a = 1;');
    assert.equal(asModule("components: { Page: 'a' },", 'ts'), "({ components: { Page: 'a' },\n });");
    assert.equal(asModule('plugin({ a: true }),', 'ts'), '[ plugin({ a: true }),\n ];');
    assert.equal(asModule('string | number', 'ts'), 'string | number');
    assert.equal(asModule('readonly a = 1;', 'ts'), 'class Example { readonly a = 1;\n }');
    assert.equal(asModule('find(id: string): string', 'ts'), 'declare function find(id: string): string\n;');
  });

  it('keeps the imports out of the wrapper', () => {
    const text = page("import { A } from 'a';", '', '<A />', '<b>text</b>');
    assert.equal(asModule(text, 'tsx'), page("import { A } from 'a';", '', 'const example = <><A />', '<b>text</b>', '</>;'));
  });
});

describe('namesFrom', () => {
  it('reads named, type, renamed and lazy imports of one source', () => {
    const text = page(
      "import type { Page, Hero as HeroData } from './types';",
      "import one, { type Two } from './types';",
      "import { Other } from './other';",
      "const lazy = () => import('./types').then(m => m.Lazy);"
    );
    assert.deepEqual(namesFrom('./types', text), ['Page', 'Hero', 'Two', 'Lazy']);
  });
});
