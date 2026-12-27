#!/usr/bin/env node
/**
 * Says whether the packages changed since the last snapshot on npm, for the snapshot job of
 * `publish.yml`: a push that changes nothing the packages ship publishes no snapshot.
 *
 * Usage:
 *   node scripts/snapshot-changes.mjs   # prints the changed files, and `changed=…` for $GITHUB_OUTPUT
 *
 * It compares with the commit of the last snapshot (npm keeps it as `gitHead`), not with the push
 * before: a run that a newer push replaced publishes nothing, and its changes must not get lost.
 * When it can't tell (npm doesn't answer, the commit is gone), it says `true`.
 */

import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { packagesInPublishOrder } from './publish-packages.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const REGISTRY = 'https://registry.npmjs.org';

/** Outside `packages/`: the versions the packages are built with, and Angular's build. */
const ROOT_FILES = ['package.json', 'angular.json', 'tsconfig.json'];

/** Files of a package that are neither shipped nor used by its build. */
const NOT_SHIPPED = [/\.(test|spec)\.[cm]?[jt]sx?$/, /\/__fixtures__\//, /^packages\/[^/]+\/CONTRIBUTING\.md$/];

function git(...args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf-8' });
}

/**
 * Keeps the files that can change what a package ships: its source, build settings, `README.md`,
 * `AGENTS.md` and `docs/`.
 *
 * @param {string[]} files Paths relative to the repository root.
 * @returns {string[]}
 */
export function shippedFiles(files) {
  return files.filter(
    file => ROOT_FILES.includes(file) || (file.startsWith('packages/') && !NOT_SHIPPED.some(pattern => pattern.test(file)))
  );
}

/** The commit of the last snapshot: that of the package published last, so all of them have it. */
async function lastSnapshotCommit() {
  const { name } = packagesInPublishOrder(ROOT).at(-1);
  const response = await fetch(`${REGISTRY}/${name.replace('/', '%2f')}/dev`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`npm answered ${response.status} when asked for ${name}@dev`);
  const { version, gitHead } = await response.json();
  if (!gitHead) throw new Error(`${name}@${version} names no commit`);
  return { version, gitHead };
}

// ─── Main ─────────────────────────────────────────────────────────────────────

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let changed = true;

  try {
    const { version, gitHead } = await lastSnapshotCommit();
    // The workflow's checkout holds one commit only. A full clone is left alone: `--depth` would cut its history off.
    if (git('rev-parse', '--is-shallow-repository').trim() === 'true') git('fetch', '--quiet', '--depth=1', 'origin', gitHead);
    const files = shippedFiles(git('diff', '--name-only', gitHead, 'HEAD').split('\n').filter(Boolean));
    changed = files.length > 0;
    console.log(`${files.length} file(s) the packages ship or are built with changed since ${version} (${gitHead.slice(0, 7)}).`);
    for (const file of files) console.log(`  ${file}`);
  } catch (error) {
    console.log(`Can't compare with the last snapshot, so it counts as changed: ${error.message}`);
  }

  console.log(`changed=${changed}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
}
