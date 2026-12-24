import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';

import { build } from 'vite';

const ENTRY = 'virtual:entry';
const UNKNOWN = `{ type: 'doc', content: [{ type: 'fromTheFuture' }] }`;
const IMAGE = `{ type: 'doc', content: [{ type: 'image', attrs: { asset: { kind: 'asset', uri: 'one' }, alt: 'One' } }] }`;

const RENDERS = {
  '@localess/richtext': `import { renderRichTextToHtml } from '@localess/richtext';
    renderRichTextToHtml(${UNKNOWN}); renderRichTextToHtml(${IMAGE});`,
  '@localess/richtext/html-parser': `import { parseHtmlToRichText } from '@localess/richtext/html-parser';
    parseHtmlToRichText('<p>One</p><video></video>');`,
  '@localess/react': `import { renderRichText } from '@localess/react';
    renderRichText(${UNKNOWN}); renderRichText(${IMAGE});`,
  '@localess/vue': `import { renderRichText } from '@localess/vue';
    renderRichText(${UNKNOWN}); renderRichText(${IMAGE});`,
};

/** What a browser's console gets from `code`, bundled by Vite: a context of its own, which has no `process`. */
async function browserWarnings(code: string, mode: 'development' | 'production'): Promise<string[]> {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = mode;
  try {
    const result = await build({
      root: fileURLToPath(new URL('.', import.meta.url)),
      configFile: false,
      logLevel: 'silent',
      mode,
      plugins: [{ name: 'entry', resolveId: id => (id === ENTRY ? id : undefined), load: id => (id === ENTRY ? code : undefined) }],
      build: { write: false, rollupOptions: { input: ENTRY, output: { format: 'iife' } } },
    });
    const { output } = (Array.isArray(result) ? result[0] : result) as { output: { type: string; code?: string }[] };
    const warnings: string[] = [];
    const console = { log() {}, error() {}, warn: (message: string) => warnings.push(message) };
    runInContext(output.find(file => file.type === 'chunk')!.code!, createContext({ console, URL, setTimeout }));
    return warnings;
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
}

describe('warnings for the developer', () => {
  for (const [name, code] of Object.entries(RENDERS)) {
    it(`${name}: show in the browser in development, and not in a production build`, async () => {
      assert.notDeepEqual(await browserWarnings(code, 'development'), []);
      assert.deepEqual(await browserWarnings(code, 'production'), []);
    });
  }
});
