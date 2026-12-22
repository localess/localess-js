import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, it } from 'node:test';

import { modulesOf, platformCommit, RULES, TARGET } from './update-platform-rules.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const PLATFORM = join(ROOT, '..', 'localess');
const bundle = readFileSync(join(ROOT, TARGET), 'utf8');

describe('update-platform-rules', () => {
  it('keeps a bundle that names its commit and modules, and exports every rule', async () => {
    assert.match(bundle.split('\n')[2], /^\/\/ [0-9a-f]{40,64}( with uncommitted changes)?$/);
    const modules = modulesOf(bundle);
    for (const module of Object.keys(RULES)) assert.ok(modules.includes(module), module);
    assert.deepEqual(Object.keys(await import(`../${TARGET}`)).sort(), Object.values(RULES).flat().sort());
  });

  it('keeps the bundle in step with the platform checkout next to this repository', t => {
    if (!existsSync(join(PLATFORM, Object.keys(RULES)[0]))) return t.skip(`no platform checkout at ${PLATFORM}`);
    assert.equal(
      bundle.split('\n')[2].slice(3),
      platformCommit(PLATFORM, modulesOf(bundle)),
      'the bundle is stale: run node scripts/update-platform-rules.mjs'
    );
  });
});
