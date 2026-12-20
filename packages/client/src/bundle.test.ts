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
  it.each(['index.mjs', 'index.js'])('%s imports @localess/live-preview instead of bundling a copy', file => {
    const code = built(file);
    expect(code).toMatch(/from\s*["']@localess\/live-preview["']|require\(["']@localess\/live-preview["']\)/);
    expect(code).not.toMatch(/live-preview\/dist|data-ll-id/);
  });
});
