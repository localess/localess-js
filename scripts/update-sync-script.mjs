#!/usr/bin/env node
/**
 * Copies the Localess Visual Editor sync script from a checkout of the Localess platform into the e2e mock, which serves
 * it as `/scripts/sync-v1.js`, so the browser tests run the script the editor really loads. The platform repository is
 * not reachable from CI, so the copy is committed.
 *
 * Usage: node scripts/update-sync-script.mjs [path to the platform checkout, default ../localess]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join, resolve } from 'node:path';

/** The script's source, relative to the platform checkout. */
export const SOURCE = 'packages/visual-editor-sync/src/sync-v1.ts';

/** Where the mock serves the copy from, relative to this repository. */
export const TARGET = 'e2e/mock-server/sync-v1.js';

const ROOT = resolve(import.meta.dirname, '..');

/** The copy of `source` (the TypeScript of the script at `commit`): its types stripped, under a header naming where it came from. */
export function syncScriptCopy(source, commit) {
  const header = [
    '// The Localess Visual Editor sync script, copied from the Localess platform repository (MIT License,',
    `// Copyright (c) 2020 Lessify GmbH): ${SOURCE}, its types stripped, at commit`,
    `// ${commit}`,
    '// Do not edit it here: run `node scripts/update-sync-script.mjs [path to the platform checkout]`.',
    '',
  ].join('\n');
  return header + stripTypeScriptTypes(source, { mode: 'strip' }).replace(/[ \t]+$/gm, '');
}

/**
 * The script's source in the platform checkout at `platform`, and the commit that last changed it, followed by
 * ` with uncommitted changes` when the checkout's copy differs from that commit.
 */
export function readPlatformScript(platform) {
  const source = readFileSync(join(platform, SOURCE), 'utf8');
  const git = (...args) => execFileSync('git', ['-C', platform, ...args], { encoding: 'utf8' }).trim();
  const commit = git('log', '-1', '--format=%H', '--', SOURCE);
  if (!commit) throw new Error(`${SOURCE} has no commit in ${platform}`);
  const changed = git('status', '--porcelain', '--', SOURCE) !== '';
  return { source, commit: changed ? `${commit} with uncommitted changes` : commit };
}

if (import.meta.main) {
  const platform = resolve(process.argv[2] ?? join(ROOT, '..', 'localess'));
  const { source, commit } = readPlatformScript(platform);
  writeFileSync(join(ROOT, TARGET), syncScriptCopy(source, commit));
  console.log(`Wrote ${TARGET} from ${SOURCE} at ${commit}`);
}
