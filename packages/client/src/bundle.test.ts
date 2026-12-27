import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const DIST = resolve(import.meta.dirname, '../dist');

/** Reads a built file: run `npm run build:client` first (CI builds before it tests). */
function built(file: string): string {
  return readFileSync(resolve(DIST, file), 'utf8');
}

// A copy of @localess/live-preview inside the client would make the deprecated re-exports other functions than the
// installed package's, with their own sync-script state, drifting from its version.
describe('@localess/client build', () => {
  it('imports @localess/live-preview instead of bundling a copy', () => {
    const code = built('index.js');
    expect(code).toMatch(/from\s*["']@localess\/live-preview["']/);
    expect(code).not.toMatch(/live-preview\/dist|data-ll-id/);
  });

  it('imports no Node.js module: browser-only apps bundle it too (ADR 001)', () => {
    const imports = [...built('index.js').matchAll(/(?:from|import)\s*\(?["']([^"']+)["']/g)].map(match => match[1]);
    expect(new Set(imports)).toEqual(new Set(['@localess/model', '@localess/live-preview']));
  });
});
