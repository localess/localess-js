import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { isPublished, packagesInPublishOrder, publishPackages } from './publish-packages.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const PACKAGES = ['model', 'client', 'react'].map(name => ({ name: `@localess/${name}`, version: '5.0.0', dir: `/${name}` }));

let root;

function workspace(packages) {
  root = mkdtempSync(join(tmpdir(), 'publish-packages-'));
  for (const [folder, { ngPackage, ...manifest }] of Object.entries(packages)) {
    const dir = join(root, 'packages', folder);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: `@localess/${folder}`, version: '5.0.0', ...manifest }));
    if (ngPackage) writeFileSync(join(dir, 'ng-package.json'), JSON.stringify(ngPackage));
  }
  return root;
}

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = undefined;
});

describe('packagesInPublishOrder', () => {
  it('puts every package of this repository after the packages it depends on', () => {
    const names = packagesInPublishOrder(ROOT).map(it => it.name);
    assert.equal(names.length, 12);
    assert.equal(names[0], '@localess/model');
    const before = (a, b) => assert.ok(names.indexOf(a) < names.indexOf(b), `${a} before ${b}`);
    before('@localess/live-preview', '@localess/client');
    before('@localess/schema', '@localess/cli');
    before('@localess/client', '@localess/angular');
    before('@localess/richtext', '@localess/react');
    before('@localess/vue', '@localess/nuxt');
  });

  it('leaves private packages out, and publishes an ng-packagr library from its build output', () => {
    const at = workspace({
      angular: { ngPackage: { dest: 'dist' }, peerDependencies: { '@localess/model': '5.0.0' } },
      internal: { private: true },
      model: {},
    });
    assert.deepEqual(
      packagesInPublishOrder(at).map(it => it.dir),
      [join(at, 'packages/model'), join(at, 'packages/angular/dist')]
    );
  });

  it('refuses packages that depend on each other', () => {
    const at = workspace({ a: { dependencies: { '@localess/b': '*' } }, b: { dependencies: { '@localess/a': '*' } } });
    assert.throws(() => packagesInPublishOrder(at), /@localess\/a → @localess\/b → @localess\/a/);
  });
});

describe('isPublished', () => {
  const answering = status => async () => new Response(null, { status });

  it('reads 200 as published and 404 as not', async () => {
    assert.equal(await isPublished('@localess/model', '5.0.0', answering(200)), true);
    assert.equal(await isPublished('@localess/model', '5.0.0', answering(404)), false);
  });

  it('throws for any other answer', async () => {
    await assert.rejects(isPublished('@localess/model', '5.0.0', answering(503)), /503/);
  });

  it('asks for the scoped name and the exact version', async () => {
    let asked;
    await isPublished('@localess/model', '5.0.0', async url => {
      asked = url;
      return new Response(null, { status: 200 });
    });
    assert.equal(asked, 'https://registry.npmjs.org/@localess%2fmodel/5.0.0');
  });
});

describe('publishPackages', () => {
  const log = () => {};

  it('publishes what npm does not have, in order', async () => {
    const sent = [];
    const result = await publishPackages(PACKAGES, {
      published: async name => name === '@localess/model',
      publish: pkg => sent.push(pkg.name) > 0,
      log,
    });
    assert.deepEqual(sent, ['@localess/client', '@localess/react']);
    assert.deepEqual(result, { published: sent, skipped: ['@localess/model'] });
  });

  it('stops at the first failure, and a second run publishes the rest', async () => {
    const npm = new Set();
    let failing = true;
    const options = {
      published: async name => npm.has(name),
      publish: pkg => {
        if (failing && pkg.name === '@localess/client') return false;
        npm.add(pkg.name);
        return true;
      },
      log,
    };
    await assert.rejects(publishPackages(PACKAGES, options), /client@5\.0\.0 was not published.*client, @localess\/react/);
    assert.deepEqual([...npm], ['@localess/model']);

    failing = false;
    const { published, skipped } = await publishPackages(PACKAGES, options);
    assert.deepEqual(published, ['@localess/client', '@localess/react']);
    assert.deepEqual(skipped, ['@localess/model']);
  });
});
