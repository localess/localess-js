import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fixDeclarationImports, rewriteSvelteImports } from './declaration-imports.mjs';

describe('rewriteSvelteImports', () => {
  it('appends .js to relative .svelte specifiers', () => {
    const content = [
      "export { default as LocalessComponent } from './components/LocalessComponent.svelte';",
      "export { escapeHtml, default as LocalessRichText } from '../components/LocalessRichText.svelte';",
      'type Props = import("./components/LocalessDocument.svelte").Props;',
      "export * from './components/Other.svelte';",
    ].join('\n');

    expect(rewriteSvelteImports(content)).toBe(
      [
        "export { default as LocalessComponent } from './components/LocalessComponent.svelte.js';",
        "export { escapeHtml, default as LocalessRichText } from '../components/LocalessRichText.svelte.js';",
        'type Props = import("./components/LocalessDocument.svelte.js").Props;',
        "export * from './components/Other.svelte.js';",
      ].join('\n'),
    );
  });

  it('leaves other specifiers alone', () => {
    const content = [
      "export * from './models/index.js';",
      "import type { Component } from 'svelte';",
      "export { default } from 'some-package/Thing.svelte';",
      "export { default as A } from './A.svelte.js';",
    ].join('\n');

    expect(rewriteSvelteImports(content)).toBe(content);
  });
});

describe('fixDeclarationImports', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'localess-svelte-dts-'));
    await mkdir(join(dir, 'components'));
    await writeFile(join(dir, 'components', 'A.svelte.d.ts'), 'export default A;');
    await writeFile(join(dir, 'utils.d.ts'), 'export declare const x: number;');
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('rewrites the declaration files in place', async () => {
    await writeFile(join(dir, 'index.d.ts'), "export { default as A } from './components/A.svelte';\nexport * from './utils.js';");

    await fixDeclarationImports(dir);

    expect(await readFile(join(dir, 'index.d.ts'), 'utf8')).toBe(
      "export { default as A } from './components/A.svelte.js';\nexport * from './utils.js';",
    );
  });

  it('fails when a relative import has no declaration file', async () => {
    await writeFile(join(dir, 'index.d.ts'), "export { default as B } from './components/B.svelte';\nexport * from './missing.js';");

    await expect(fixDeclarationImports(dir)).rejects.toThrow(
      /index\.d\.ts: '\.\/components\/B\.svelte\.js' has no declaration file\n.*index\.d\.ts: '\.\/missing\.js' has no declaration file/,
    );
  });
});
