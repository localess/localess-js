import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Build and test tools whose version lives in the root `package.json` only, so the packages can't drift apart. */
const SHARED_TOOLS = [
  '@playwright/test',
  '@types/node',
  '@vitest/coverage-v8',
  '@vue/language-core',
  'typescript',
  'vite',
  'vite-plugin-dts',
  'vitest',
];

function readManifest(dir) {
  return JSON.parse(readFileSync(resolve(ROOT, dir, 'package.json'), 'utf-8'));
}

describe('shared tools', () => {
  it('are devDependencies of the root', () => {
    const { devDependencies } = readManifest('.');
    assert.deepEqual(
      SHARED_TOOLS.filter(tool => !devDependencies[tool]),
      []
    );
  });

  it('are in no dependencies or devDependencies of a package', () => {
    const listed = readdirSync(resolve(ROOT, 'packages')).flatMap(name => {
      const { dependencies, devDependencies } = readManifest(`packages/${name}`);
      return SHARED_TOOLS.filter(tool => dependencies?.[tool] || devDependencies?.[tool]).map(tool => `${name}: ${tool}`);
    });
    assert.deepEqual(listed, []);
  });
});
