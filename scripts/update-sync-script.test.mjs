import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { readPlatformScript, SOURCE, syncScriptCopy, TARGET } from './update-sync-script.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const PLATFORM = join(ROOT, '..', 'localess');

describe('update-sync-script', () => {
  it('strips the types and trailing spaces, under a header naming the source and commit', () => {
    const copy = syncScriptCopy('const sdk: string | undefined = undefined;   \nfunction f(a: number): number {\n  return a;\n}\n', 'abc123');
    const [header, code] = [copy.split('\n').slice(0, 4), copy.split('\n').slice(4).join('\n')];
    assert.match(header.join('\n'), new RegExp(`${SOURCE}, its types stripped, at commit\n// abc123\n`));
    assert.equal(code.replace(/ +/g, ' '), 'const sdk = undefined;\nfunction f(a ) {\n return a;\n}\n');
    assert.doesNotMatch(copy, /[ \t]$/m);
  });

  it('keeps a copy that parses and names its commit', () => {
    const copy = readFileSync(join(ROOT, TARGET), 'utf8');
    assert.match(copy.split('\n')[2], /^\/\/ [0-9a-f]{40,64}( with uncommitted changes)?$/);
    assert.doesNotThrow(() => new Function(copy));
  });

  it('keeps the copy in step with the platform checkout next to this repository', t => {
    if (!existsSync(join(PLATFORM, SOURCE))) return t.skip(`no platform checkout at ${PLATFORM}`);
    const { source, commit } = readPlatformScript(PLATFORM);
    assert.equal(
      readFileSync(join(ROOT, TARGET), 'utf8'),
      syncScriptCopy(source, commit),
      'the copy is stale: run node scripts/update-sync-script.mjs'
    );
  });
});
