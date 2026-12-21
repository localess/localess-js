import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bundledDependencyFiles } from './pack-smoke-test.mjs';

describe('bundledDependencyFiles', () => {
  it('flags a workspace package written under its own dist/', () => {
    assert.deepEqual(bundledDependencyFiles(['dist/index.js', 'dist/model/dist/index.js']), ['dist/model/dist/index.js']);
    assert.deepEqual(bundledDependencyFiles(['dist/packages/model/dist/index.js']), ['dist/packages/model/dist/index.js']);
  });

  it('flags an npm package written under node_modules/', () => {
    assert.deepEqual(bundledDependencyFiles(['dist/node_modules/morphdom/dist/morphdom-esm.js']), [
      'dist/node_modules/morphdom/dist/morphdom-esm.js',
    ]);
  });

  it('accepts ordinary output', () => {
    const files = [
      'dist/index.js',
      'dist/core/utils/index.js',
      'dist/vite/virtual-modules.d.ts',
      'fesm2022/localess-angular.mjs',
      'dist/runtime/components/localess-component.vue',
      'docs/setup.md',
      'package.json',
    ];
    assert.deepEqual(bundledDependencyFiles(files), []);
  });
});
