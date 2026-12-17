import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { verifyPublishManifests } from './verify-publish-manifests.mjs';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf-8'));
}

describe('verifyPublishManifests: repository.url', () => {
  let root;

  function writePackage(repository) {
    mkdirSync(join(root, 'packages/model'), { recursive: true });
    writeFileSync(
      join(root, 'packages/model/package.json'),
      JSON.stringify({ name: '@localess/model', version: '1.2.3', repository })
    );
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'verify-manifests-'));
  });

  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('accepts the repository the release is built in', () => {
    writePackage({ type: 'git', url: 'git+https://github.com/localess/localess-js.git' });
    assert.deepEqual(verifyPublishManifests(root, '1.2.3', 'localess/localess-js'), []);
  });

  it('reports another repository, naming both, because npm refuses its provenance', () => {
    writePackage({ type: 'git', url: 'git+https://github.com/Lessify/localess-js.git' });
    const problems = verifyPublishManifests(root, '1.2.3', 'localess/localess-js');
    assert.equal(problems.length, 1);
    assert.match(problems[0], /@localess\/model — repository\.url is "git\+https:\/\/github\.com\/Lessify\/localess-js\.git"/);
    assert.match(problems[0], /expected "git\+https:\/\/github\.com\/localess\/localess-js\.git"/);
  });

  it('reports a missing repository', () => {
    writePackage(undefined);
    assert.match(verifyPublishManifests(root, '1.2.3', 'localess/localess-js')[0], /repository\.url is missing/);
  });
});

describe('repository', () => {
  it('has the repository.url of the root in every package', () => {
    const { url } = readJson(join(REPO_ROOT, 'package.json')).repository;
    const other = readdirSync(join(REPO_ROOT, 'packages')).filter(
      name => readJson(join(REPO_ROOT, 'packages', name, 'package.json')).repository?.url !== url
    );
    assert.deepEqual(other, []);
  });
});
