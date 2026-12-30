#!/usr/bin/env node
/**
 * Marks the test versions on npm (`5.0.0-dev.…`, `3.0.1-next.…`) that are older than the latest
 * release as deprecated: they stay installable, with a warning. Releases are never touched.
 * Also removes the `next` dist-tag where it points to a version older than `latest`.
 *
 * `publish.yml` runs it after a release, with the token in the secret `NPM_DEPRECATE_TOKEN`. By hand,
 * after a release, on a computer logged in to npm (`npm login`):
 *   node scripts/deprecate-prereleases.mjs         # only say what would change
 *   node scripts/deprecate-prereleases.mjs --run   # change it; npm asks for the second factor
 *
 * `--release 5.1.0` waits until npm shows that release, or a later one, as `latest`: npm takes some
 * minutes after a publish, and until then the release's own test versions would be left out.
 *
 * Undo, for one package: npm deprecate "@localess/react@<range printed>" ""
 */

import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { packagesInPublishOrder } from './publish-packages.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const REGISTRY = 'https://registry.npmjs.org';

const USAGE = 'Usage: node scripts/deprecate-prereleases.mjs [--run] [--release <major.minor.patch>]';

const VERSION = /^(\d+)\.(\d+)\.(\d+)(-.+)?$/;

// ─── API ─────────────────────────────────────────────────────────────────────

function release(version) {
  const match = VERSION.exec(version);
  if (!match) throw new Error(`Not a version: "${version}"`);
  return { numbers: match.slice(1, 4).map(Number), base: match.slice(1, 4).join('.'), prerelease: !!match[4] };
}

function compare(a, b) {
  const index = a.findIndex((number, at) => number !== b[at]);
  return index === -1 ? 0 : a[index] - b[index];
}

/**
 * Plans what to deprecate for one package.
 *
 * @param {{ versions: Record<string, { deprecated?: string }>, 'dist-tags': Record<string, string> }} packument npm's answer for the package.
 * @returns {{ versions: string[], range: string, removeNext: boolean }} `range` matches exactly the
 *   test versions of the releases it names: `>=5.0.0-0 <5.0.0` holds `5.0.0-dev.1` and not `5.0.0`.
 */
export function deprecationPlan(packument) {
  const { latest, next } = packument['dist-tags'];
  const latestRelease = release(latest);
  if (latestRelease.prerelease) throw new Error(`latest is a test version: ${latest}`);

  /** A test version of the latest release itself, or of an earlier one. */
  const isOld = version => release(version).prerelease && compare(release(version).numbers, latestRelease.numbers) <= 0;

  const versions = Object.keys(packument.versions).filter(version => isOld(version) && !packument.versions[version].deprecated);
  const bases = [...new Map(versions.map(version => [release(version).base, release(version).numbers]))].sort((a, b) =>
    compare(a[1], b[1])
  );

  return {
    versions,
    range: bases.map(([base]) => `>=${base}-0 <${base}`).join(' || '),
    removeNext: next !== undefined && isOld(next),
  };
}

/**
 * Reads a package from npm, again and again until its `latest` is the given release or a later one.
 *
 * @template {{ 'dist-tags': Record<string, string> }} T
 * @param {() => Promise<T>} read Asks npm for the package.
 * @param {string | undefined} expected The release to wait for; without it the first answer counts.
 * @param {object} [options]
 * @param {number} [options.attempts]
 * @param {() => Promise<unknown>} [options.pause] Waits between two attempts.
 * @returns {Promise<T>}
 * @throws When `latest` is still older after the last attempt.
 */
export async function readReleased(read, expected, { attempts = 20, pause = () => setTimeout(30_000) } = {}) {
  for (let attempt = 1; ; attempt++) {
    const packument = await read();
    const { latest } = packument['dist-tags'];
    if (!expected || compare(release(latest).numbers, release(expected).numbers) >= 0) return packument;
    if (attempt === attempts) throw new Error(`npm still shows ${latest} as latest, not ${expected}. Run it again later.`);
    await pause();
  }
}

/**
 * The `spawnSync` arguments that start npm. On Windows npm is `npm.cmd`, which only a shell can start:
 * there every argument is quoted, because a range holds `<`, `>` and `|`.
 *
 * @param {string[]} args
 * @param {string} [platform]
 * @returns {[string, string[], import('node:child_process').SpawnSyncOptions]}
 */
export function npmCommand(args, platform = process.platform) {
  if (platform !== 'win32') return ['npm', args, { stdio: 'inherit' }];
  const unsafe = args.find(arg => /["%\r\n]/.test(arg));
  if (unsafe !== undefined) throw new Error(`Cannot pass this to npm on Windows: ${unsafe}`);
  return [['npm', ...args.map(arg => `"${arg}"`)].join(' '), [], { stdio: 'inherit', shell: true }];
}

// ─── Main ─────────────────────────────────────────────────────────────────────

function options() {
  try {
    const { values } = parseArgs({ options: { run: { type: 'boolean', default: false }, release: { type: 'string' } } });
    if (values.release !== undefined && release(values.release).prerelease) throw new Error(`Not a release: "${values.release}"`);
    return values;
  } catch (error) {
    console.error(`\n${error.message}\n${USAGE}\n`);
    process.exit(1);
  }
}

async function readPackument(name) {
  const response = await fetch(`${REGISTRY}/${name.replace('/', '%2f')}`, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`npm answered ${response.status} when asked for ${name}`);
  return response.json();
}

function npm(...args) {
  const { status, error } = spawnSync(...npmCommand(args));
  if (error) throw new Error(`npm could not be started: ${error.message}`);
  if (status !== 0) throw new Error(`npm ${args[0]} failed for ${args.at(-2)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { run, release: expected } = options();

  try {
    for (const { name } of packagesInPublishOrder(ROOT)) {
      const packument = await readReleased(() => readPackument(name), expected);
      const { latest, next } = packument['dist-tags'];
      const { versions, range, removeNext } = deprecationPlan(packument);

      console.log(`\n${name} (latest ${latest}): ${versions.length} test version(s) to deprecate`);
      if (versions.length > 0) {
        console.log(`  range: ${range}`);
        if (run) npm('deprecate', '--loglevel', 'warn', `${name}@${range}`, `Test version. Use ${latest} or later.`);
      }
      if (removeNext) {
        console.log(`  the "next" tag points to ${next}: to remove`);
        if (run) npm('dist-tag', 'rm', name, 'next');
      }
    }
    console.log(run ? '\nDone.\n' : '\nNothing was changed. Run it again with --run to do this.\n');
  } catch (error) {
    console.error(`\n${error.message}\n`);
    process.exitCode = 1;
  }
}
