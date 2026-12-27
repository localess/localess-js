#!/usr/bin/env node
/**
 * Publishes every publishable package to npm, dependencies first.
 *
 * Usage:
 *   node scripts/publish-packages.mjs            # as `latest`
 *   node scripts/publish-packages.mjs --tag dev  # under another dist-tag
 *   node scripts/publish-packages.mjs --dry-run  # only say what would be published
 *
 * A version on npm can't be published again, so a package whose version is already there is skipped:
 * a run that failed halfway can be run again and publishes the rest. The first failure stops the run.
 * With dependencies first, no package reaches npm before the `@localess/*` packages it depends on.
 *
 * Run it after `set-publish-version.mjs` and the build.
 */

import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { resolvePublishDir } from './verify-publish-manifests.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const REGISTRY = 'https://registry.npmjs.org';

const DEPENDENCY_FIELDS = ['dependencies', 'peerDependencies'];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf-8'));
}

function publishToNpm({ dir }, tag) {
  const args = ['publish', '--access', 'public', '--provenance', '--ignore-scripts'];
  if (tag) args.push('--tag', tag);
  return spawnSync('npm', args, { cwd: dir, stdio: 'inherit' }).status === 0;
}

// ─── API ─────────────────────────────────────────────────────────────────────

/**
 * Lists the packages to publish, each after every `@localess/*` package it depends on.
 *
 * @param {string} root Absolute path to the monorepo root.
 * @returns {{ name: string, version: string, dir: string }[]} `dir` is the directory npm publishes.
 */
export function packagesInPublishOrder(root) {
  const base = resolve(root, 'packages');
  const packages = new Map();

  for (const entry of readdirSync(base, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const packageDir = resolve(base, entry.name);
    const pkg = readJson(resolve(packageDir, 'package.json'));
    if (pkg.private === true) continue;
    packages.set(pkg.name, { pkg, dir: resolvePublishDir(packageDir) });
  }

  const ordered = [];
  const state = new Map();

  function visit(name, path) {
    if (state.get(name) === 'done') return;
    if (state.get(name) === 'visiting') throw new Error(`Packages depend on each other: ${[...path, name].join(' → ')}`);
    state.set(name, 'visiting');

    const { pkg, dir } = packages.get(name);
    for (const field of DEPENDENCY_FIELDS) {
      for (const dependency of Object.keys(pkg[field] ?? {})) {
        if (packages.has(dependency)) visit(dependency, [...path, name]);
      }
    }

    state.set(name, 'done');
    ordered.push({ name, version: pkg.version, dir });
  }

  for (const name of [...packages.keys()].sort()) visit(name, []);
  return ordered;
}

/**
 * Asks npm whether a version of a package is published. Only a `404` means it is not: any other
 * failure throws, so a registry that is down is never read as "not published yet".
 *
 * @param {string} name Package name.
 * @param {string} version Exact version.
 * @param {typeof fetch} request
 * @returns {Promise<boolean>}
 */
export async function isPublished(name, version, request = fetch) {
  const response = await request(`${REGISTRY}/${name.replace('/', '%2f')}/${version}`, { signal: AbortSignal.timeout(30_000) });
  if (response.ok) return true;
  if (response.status === 404) return false;
  throw new Error(`npm answered ${response.status} when asked for ${name}@${version}`);
}

/**
 * Publishes the packages in the order given, leaving out those npm already has.
 *
 * @param {{ name: string, version: string, dir: string }[]} packages
 * @param {object} options
 * @param {(name: string, version: string) => Promise<boolean>} options.published
 * @param {(pkg: { name: string, version: string, dir: string }) => boolean} options.publish Returns whether it succeeded.
 * @param {(line: string) => void} [options.log]
 * @returns {Promise<{ published: string[], skipped: string[] }>}
 * @throws When a package can't be published; those after it are not tried.
 */
export async function publishPackages(packages, { published, publish, log = console.log }) {
  const result = { published: [], skipped: [] };

  for (const pkg of packages) {
    const id = `${pkg.name}@${pkg.version}`;

    if (await published(pkg.name, pkg.version)) {
      log(`Skipping ${id}: already on npm`);
      result.skipped.push(pkg.name);
      continue;
    }

    log(`Publishing ${id} from ${pkg.dir}`);
    if (!publish(pkg)) {
      const left = packages.slice(packages.indexOf(pkg)).map(it => it.name);
      throw new Error(`${id} was not published. Not on npm yet: ${left.join(', ')}. Run the job again to publish them.`);
    }
    result.published.push(pkg.name);
  }

  return result;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const tagIndex = args.indexOf('--tag');
  const tag = tagIndex === -1 ? undefined : args[tagIndex + 1];
  const unknown = args.filter((arg, index) => arg !== '--dry-run' && arg !== '--tag' && (tagIndex === -1 || index !== tagIndex + 1));

  if (unknown.length > 0 || (tagIndex !== -1 && (!tag || tag.startsWith('-')))) {
    console.error('\nUsage: node scripts/publish-packages.mjs [--tag <dist-tag>] [--dry-run]\n');
    process.exit(1);
  }

  try {
    const { published, skipped } = await publishPackages(packagesInPublishOrder(ROOT), {
      published: isPublished,
      publish: pkg => dryRun || publishToNpm(pkg, tag),
    });
    console.log(`\n${dryRun ? 'Would publish' : 'Published'} ${published.length} package(s), skipped ${skipped.length}.\n`);
  } catch (error) {
    console.error(`\n${error.message}\n`);
    process.exit(1);
  }
}
