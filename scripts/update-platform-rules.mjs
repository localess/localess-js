#!/usr/bin/env node
/**
 * Bundles the Localess platform's own rules for the Management API's requests (what a push body may hold, what a schema
 * push creates, updates and refuses, how translations are stored and served) into the e2e mock, so that the mock
 * refuses exactly what Localess refuses. The platform repository is not reachable from CI, so the bundle is committed.
 *
 * Usage: node scripts/update-platform-rules.mjs [path to the platform checkout, default ../localess]
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { build } from 'vite';

/** Where the mock imports the bundle from, relative to this repository. */
export const TARGET = 'e2e/mock-server/platform-rules.mjs';

/** What the bundle holds, by the platform module it comes from, relative to the platform checkout. */
export const RULES = {
  'packages/shared/src/models/schema.zod.ts': ['zSchemaPush'],
  'packages/shared/src/models/schema.model.ts': ['isSchemaInUse'],
  'packages/shared/src/content.ts': ['holdsBlockOf'],
  'packages/shared/src/schema-loss.ts': ['collectLosses', 'unacceptedLosses'],
  'packages/shared/src/schema-deprecation.ts': ['collectDeprecations'],
  'packages/shared/src/models/translation.zod.ts': ['zTranslationKeysDelete', 'zTranslationValuesCreate', 'zTranslationValuesUpdate'],
  'packages/shared/src/models/translation.model.ts': ['isTranslationKey'],
  'apps/server/src/modules/schemas/utils/schema-conflicts.ts': ['lossMessages', 'pushRefusedMessage'],
  'apps/server/src/modules/schemas/utils/schema-usage.ts': ['leftOutUsages', 'usedByFields'],
  'apps/server/src/shared/utils/schema.utils.ts': ['docSchemaToExport', 'planSchemaPush'],
  'apps/server/src/modules/translations/utils/translation.utils.ts': ['buildTranslationMap', 'storedLocaleValues'],
};

const ROOT = resolve(import.meta.dirname, '..');

/** The platform modules `bundle` is made of: the bundler names each in a comment before its code. */
export function modulesOf(bundle) {
  return [...bundle.matchAll(/^\/\/ ((?:apps|packages)\/\S+\.ts)$/gm)].map(([, file]) => file);
}

/** The last commit of the checkout at `platform` that changed one of `modules`, with ` with uncommitted changes` when it has some. */
export function platformCommit(platform, modules) {
  const git = (...args) => execFileSync('git', ['-C', platform, ...args], { encoding: 'utf8' }).trim();
  const commit = git('log', '-1', '--format=%H', '--', ...modules);
  if (!commit) throw new Error(`${modules.join(', ')} have no commit in ${platform}`);
  return git('status', '--porcelain', '--', ...modules) === '' ? commit : `${commit} with uncommitted changes`;
}

/** The header of the bundle made at `commit`. */
export function rulesHeader(commit) {
  return [
    "// The Localess platform's rules for the Management API, bundled from the Localess platform repository (MIT License,",
    '// Copyright (c) 2020 Lessify GmbH) at commit',
    `// ${commit}`,
    '// Do not edit it here: run `node scripts/update-platform-rules.mjs [path to the platform checkout]`.',
    '',
  ].join('\n');
}

/** The rules of the platform checkout at `platform` as one module, `zod` left as an import. */
export async function bundleRules(platform) {
  const entry = 'virtual:platform-rules';
  const source = Object.entries(RULES).map(([file, names]) => `export { ${names.join(', ')} } from ${JSON.stringify(join(platform, file))};`);
  const { output } = await build({
    configFile: false,
    logLevel: 'warn',
    root: platform,
    resolve: { alias: { '@localess/shared': join(platform, 'packages/shared/src/index.ts') } },
    plugins: [
      {
        name: 'platform-rules',
        resolveId: id => (id === entry ? entry : undefined),
        load: id => (id === entry ? source.join('\n') : undefined),
      },
    ],
    build: {
      write: false,
      minify: false,
      ssr: true,
      target: 'node24',
      rolldownOptions: { input: entry, external: ['zod'], preserveEntrySignatures: 'strict' },
    },
  });
  // The bundler names each module by its path from here: name it by its path in the platform repository.
  return output[0].code.replaceAll(`// ${relative(process.cwd(), platform)}/`, '// ');
}

if (import.meta.main) {
  const platform = resolve(process.argv[2] ?? join(ROOT, '..', 'localess'));
  const bundle = await bundleRules(platform);
  const commit = platformCommit(platform, modulesOf(bundle));
  writeFileSync(join(ROOT, TARGET), rulesHeader(commit) + bundle);
  console.log(`Wrote ${TARGET} at ${commit}`);
}
