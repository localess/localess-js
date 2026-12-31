import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { readAudit, shippedDependencies } from './audit-shipped.mjs';

describe('shippedDependencies', () => {
  let root;

  const writePackage = (dir, manifest) => {
    mkdirSync(join(root, 'packages', dir), { recursive: true });
    writeFileSync(join(root, 'packages', dir, 'package.json'), JSON.stringify(manifest));
  };

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'audit-shipped-test-'));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("takes what each package installs, without this repository's own packages, dev and peer dependencies", () => {
    writePackage('model', { name: '@localess/model' });
    writePackage('client', { name: '@localess/client', dependencies: { '@localess/model': '*' } });
    writePackage('nuxt', {
      name: '@localess/nuxt',
      dependencies: { '@localess/client': '*', h3: '^1.0.0' },
      optionalDependencies: { chokidar: '^6.0.0' },
      devDependencies: { vitest: '^5.0.0' },
      peerDependencies: { nuxt: '^4.0.0' },
    });
    writePackage('internal', { name: '@localess/internal', private: true, dependencies: { tar: '^7.0.0' } });

    assert.deepEqual(shippedDependencies(root), [{ name: '@localess/nuxt', dependencies: { h3: '^1.0.0', chokidar: '^6.0.0' } }]);
  });
});

describe('readAudit', () => {
  const vulnerability = (name, severity, via = [{ title: 'Bad', url: 'https://example.com/a' }]) => ({
    name,
    severity,
    range: '<2.0.0',
    via,
  });

  it('fails on high and critical, and lists the rest', () => {
    const vulnerabilities = {
      tar: vulnerability('tar', 'high'),
      h3: vulnerability('h3', 'critical', ['tar']),
      glob: vulnerability('glob', 'moderate'),
    };

    assert.deepEqual(readAudit({ vulnerabilities }), {
      failing: ['high: tar <2.0.0: Bad (https://example.com/a)', 'critical: h3 <2.0.0: through tar'],
      others: ['moderate: glob <2.0.0: Bad (https://example.com/a)'],
    });
  });

  it('finds nothing in a clean report', () => assert.deepEqual(readAudit({ vulnerabilities: {} }), { failing: [], others: [] }));

  it('is undefined when the service gave no report', () => {
    assert.equal(readAudit({ message: 'request to https://registry.npmjs.org failed' }), undefined);
    assert.equal(readAudit(undefined), undefined);
  });
});
