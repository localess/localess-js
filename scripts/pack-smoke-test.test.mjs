import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { bundledDependencyFiles, undeclaredImports } from './pack-smoke-test.mjs';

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

describe('undeclaredImports', () => {
  const manifest = { name: '@localess/nuxt', dependencies: { '@nuxt/kit': '^4.0.0' }, peerDependencies: { nuxt: '^4.0.0' } };

  it('flags a package the manifest does not declare, once', () => {
    const code = "import { defineEventHandler } from 'h3';\nconst schema = await import('@nuxt/schema/config');";
    const sources = [
      { path: 'dist/module.mjs', code },
      { path: 'dist/other.mjs', code },
    ];
    assert.deepEqual(undeclaredImports(manifest, sources), [
      { name: 'h3', path: 'dist/module.mjs' },
      { name: '@nuxt/schema', path: 'dist/module.mjs' },
    ]);
  });

  it('accepts declared packages, peers, itself, Node.js, relative and virtual modules, and imports in comments', () => {
    const code = [
      "import '@nuxt/kit';",
      "import 'nuxt/app';",
      "import '@localess/nuxt/server';",
      "import 'node:fs';",
      "import 'path';",
      "import './registry.js';",
      "import '#app';",
      "import 'virtual:localess';",
      "/** import 'left-out'; */",
    ].join('\n');
    assert.deepEqual(undeclaredImports(manifest, [{ path: 'dist/module.mjs', code }]), []);
  });
});
