import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { anchors, INLINED_BUDGET, links, slug, verifyAgentDocs } from './verify-agent-docs.mjs';

const AGENTS = [
  '# `@acme/pkg`: guide for coding agents',
  '',
  '## Rules',
  '',
  '- Use `@acme/pkg`.',
  '',
  '## Docs',
  '',
  '| `docs/setup.md` | set it up |',
  '',
].join('\n');

const SETUP = ['# Setup', '', '## `init()` options', '', 'See [the API](api.md#exports) and [above](#init-options).', ''].join('\n');

describe('slug and anchors', () => {
  it('follows GitHub: lower case, punctuation dropped, spaces to hyphens, repeats numbered', () => {
    assert.equal(slug('`defineLocaless()`'), 'definelocaless');
    assert.equal(slug('Live editing on a static export'), 'live-editing-on-a-static-export');
    assert.equal(slug('Prerendering pages: two clients are expected'), 'prerendering-pages-two-clients-are-expected');
    assert.deepEqual([...anchors('# A\n## A\n```\n# not\n```\n## B')], ['a', 'a-1', 'b']);
  });

  it('finds links outside code only', () => {
    assert.deepEqual(links('[a](x.md#y)\n`[b](no.md)`\n```\n[c](no.md)\n```\n[d](https://e.com)'), [
      { target: 'x.md#y', line: 1 },
      { target: 'https://e.com', line: 6 },
    ]);
  });
});

describe('verifyAgentDocs', () => {
  let dir;
  const write = (path, content) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'agent-docs-'));
    write(
      'package.json',
      JSON.stringify({ name: '@acme/pkg', files: ['dist', 'AGENTS.md', 'docs'], exports: { '.': { types: './dist/index.d.ts' } } })
    );
    write('AGENTS.md', AGENTS);
    write('docs/setup.md', SETUP);
    write('docs/api.md', '# API\n\n## Exports\n\n`init`\n');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const problems = options => verifyAgentDocs(dir, { exports: false, ...options });

  it('passes complete docs', async () => {
    write(
      'AGENTS.md',
      AGENTS.replace('| `docs/setup.md` | set it up |', '| `docs/setup.md` | set it up |\n| `docs/api.md` | look up exports |')
    );
    assert.deepEqual(await problems(), []);
  });

  it('reports a doc missing from the index, and an index entry with no file', async () => {
    write('AGENTS.md', AGENTS.replace('`docs/setup.md`', '`docs/install.md`'));
    assert.deepEqual((await problems()).sort(), [
      'AGENTS.md names docs/install.md, which does not exist',
      'docs/api.md is not in the AGENTS.md index, so no agent will find it',
      'docs/setup.md is not in the AGENTS.md index, so no agent will find it',
    ]);
  });

  it('reports links to files outside the tarball and to missing anchors', async () => {
    write('docs/api.md', '# API\n\n[repo docs](../../../docs/react.md) and [setup](setup.md#nope) and [readme](../README.md)\n');
    write('AGENTS.md', AGENTS.replace('| `docs/setup.md` | set it up |', '| `docs/setup.md` | set it up |\n| `docs/api.md` | x |'));
    const found = await problems();
    assert.equal(found.length, 4);
    assert.match(
      found.join('\n'),
      /docs\/api.md:3: links to \.\.\/\.\.\/\.\.\/docs\/react\.md, which is not AGENTS\.md or a file in docs\//
    );
    assert.match(found.join('\n'), /docs\/api.md:3: links to \.\.\/README\.md/);
    assert.match(found.join('\n'), /setup\.md has no heading with that anchor/);
    assert.match(found.join('\n'), /docs\/setup.md:5: links to api\.md#exports, but docs\/api\.md has no heading/);
  });

  it('reports an @ that starts a word outside code, and the byte budget', async () => {
    write('AGENTS.md', `${AGENTS}\n- Then @acme/pkg again.\n\n${'x'.repeat(INLINED_BUDGET)}\n`);
    const found = (await problems()).join('\n');
    assert.match(found, /AGENTS\.md:11: an `@` starts a word outside code/);
    assert.match(found, /over the 4096-byte budget/);
  });

  it('reports a package.json that does not publish the docs, and an entry point never named', async () => {
    write(
      'package.json',
      JSON.stringify({ name: '@acme/pkg', files: ['dist'], exports: { '.': { types: './dist/index.d.ts' }, './ssr': {} } })
    );
    const found = (await problems()).join('\n');
    assert.match(found, /does not list AGENTS\.md/);
    assert.match(found, /does not list docs/);
    assert.match(found, /the entry point `@acme\/pkg\/ssr` is not named/);
  });

  it('checks README links into the package, the npm home page, and skips links into the repository', async () => {
    write('AGENTS.md', AGENTS.replace('| `docs/setup.md` | set it up |', '| `docs/setup.md` | set it up |\n| `docs/api.md` | x |'));
    write(
      'README.md',
      '# Pkg\n\n[setup](./docs/setup.md#init-options) [docs](./docs) [license](../../LICENSE) [top](#pkg)\n[gone](./docs/old.md) [bad](./docs/setup.md#nope)\n'
    );
    assert.deepEqual(await problems(), [
      'README.md:4: links to ./docs/old.md, which is not in the package',
      'README.md:4: links to ./docs/setup.md#nope, but docs/setup.md has no heading with that anchor',
    ]);
  });

  it('reports exports the docs never mention, reading the .d.ts', async () => {
    write(
      'dist/index.d.ts',
      'export declare function init(): void;\nexport declare function secretHelper(): void;\nexport type Options = {};\n'
    );
    const found = await verifyAgentDocs(dir);
    assert.ok(found.includes('`@acme/pkg` exports names docs/ never mentions: Options, secretHelper'), found.join('\n'));
  });

  it('takes a re-export of @localess/model as documented there, and no other package', async () => {
    for (const name of ['@localess/model', '@acme/other']) {
      write(`node_modules/${name}/package.json`, JSON.stringify({ name, types: 'index.d.ts' }));
      write(`node_modules/${name}/index.d.ts`, 'export type Locale = { id: string };\nexport type Other = {};\n');
    }
    write(
      'dist/index.d.ts',
      "export declare function init(): void;\nexport type * from '@localess/model';\nexport type { Other as Borrowed } from '@acme/other';\n"
    );
    const found = await verifyAgentDocs(dir);
    assert.ok(found.includes('`@acme/pkg` exports names docs/ never mentions: Borrowed'), found.join('\n'));
  });

  it('takes a package re-exported whole as documented there, but wants the docs to name it', async () => {
    write(
      'AGENTS.md',
      AGENTS.replace('| `docs/setup.md` | set it up |', '| `docs/setup.md` | set it up |\n| `docs/api.md` | look up exports |')
    );
    write('node_modules/@acme/other/package.json', JSON.stringify({ name: '@acme/other', types: 'index.d.ts' }));
    write('node_modules/@acme/other/index.d.ts', 'export declare function otherHelper(): void;\n');
    write('dist/index.d.ts', "export declare function init(): void;\nexport * from '@acme/other';\n");
    const found = await verifyAgentDocs(dir);
    assert.deepEqual(found, ['`@acme/pkg` re-exports all of `@acme/other`, which docs/ never names']);
    write('docs/api.md', '# API\n\n## Exports\n\n`init`, and everything `@acme/other` exports\n');
    assert.deepEqual(await verifyAgentDocs(dir), []);
  });

  it('reads an Angular library from its ng-packagr output, and its assets instead of "files"', async () => {
    write(
      'AGENTS.md',
      AGENTS.replace('| `docs/setup.md` | set it up |', '| `docs/setup.md` | set it up |\n| `docs/api.md` | look up exports |')
    );
    write('package.json', JSON.stringify({ name: '@acme/pkg' }));
    write('ng-package.json', JSON.stringify({ dest: 'dist', assets: ['./README.md'] }));
    assert.deepEqual(await verifyAgentDocs(dir), [
      'dist/package.json does not exist; build the package before this check',
      'ng-package.json "assets" does not list AGENTS.md, so it is not published',
      'ng-package.json "assets" does not list docs, so it is not published',
    ]);
    write('ng-package.json', JSON.stringify({ dest: 'dist', assets: ['./AGENTS.md', { glob: '**/*.md', input: 'docs', output: 'docs' }] }));
    write('dist/package.json', JSON.stringify({ name: '@acme/pkg', exports: { '.': { types: './types/pkg.d.ts' } } }));
    write('dist/types/pkg.d.ts', 'export declare function init(): void;\nexport declare function hidden(): void;\n');
    assert.deepEqual(await verifyAgentDocs(dir), ['`@acme/pkg` exports names docs/ never mentions: hidden']);
  });
});
