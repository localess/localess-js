import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shippedFiles } from './snapshot-changes.mjs';

describe('shippedFiles', () => {
  it('counts the source, build settings and docs of a package', () => {
    const files = [
      'packages/react/src/index.ts',
      'packages/react/vite.config.mts',
      'packages/react/package.json',
      'packages/react/README.md',
      'packages/react/AGENTS.md',
      'packages/react/docs/nextjs.md',
      'package.json',
    ];
    assert.deepEqual(shippedFiles(files), files);
  });

  it('leaves out tests, contributor docs and everything outside the packages', () => {
    const files = [
      'packages/react/src/core/client.test.ts',
      'packages/svelte/src/lib/__fixtures__/Page.svelte',
      'packages/react/CONTRIBUTING.md',
      'docs/react.md',
      'CHANGELOG.md',
      'e2e/client.test.mts',
      'playgrounds/next-ssg/package.json',
      '.github/workflows/publish.yml',
    ];
    assert.deepEqual(shippedFiles(files), []);
  });
});
