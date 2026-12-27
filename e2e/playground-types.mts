import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { promisify } from 'node:util';

import { type MockServer, startMockServer } from './mock-server/server.mts';
import { PLAYGROUNDS, ROOT } from './playgrounds.mts';

/** Where each framework's playground keeps the types `localess type generate` writes. */
const MODELS_DIRS = ['src/shared/models', 'src/app/shared/models', 'app/shared/models', 'shared/models', 'src/models'];

const CLI = join(ROOT, 'packages/cli/dist/index.mjs');

/** The types file of the playground `name`. */
export function typesFile(name: string): string {
  const candidates = MODELS_DIRS.map(dir => join(ROOT, 'playgrounds', name, dir, 'localess.d.ts'));
  const file = candidates.find(candidate => existsSync(candidate));
  if (!file) throw new Error(`playgrounds/${name} has no localess.d.ts in ${MODELS_DIRS.join(', ')}`);
  return file;
}

/** What the built CLI's `localess type generate` writes for the space `mock` serves. */
export async function generateTypes(mock: MockServer): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'localess-types-'));
  try {
    const file = join(dir, 'localess.d.ts');
    await promisify(execFile)(process.execPath, [CLI, 'type', 'generate', '--path', file], {
      cwd: dir,
      env: {
        ...process.env,
        CI: '1',
        LOCALESS_ORIGIN: mock.origin,
        LOCALESS_SPACE: mock.space.id,
        LOCALESS_TOKEN: mock.space.managementToken,
      },
    });
    return await readFile(file, 'utf8');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** The playgrounds of `names` whose committed types are not `types`. */
export async function staleTypes(names: string[], types: string): Promise<string[]> {
  const stale = await Promise.all(names.map(async name => (await readFile(typesFile(name), 'utf8')) !== types));
  return names.filter((_, index) => stale[index]);
}

if (import.meta.main) {
  const mock = await startMockServer();
  try {
    const types = await generateTypes(mock);
    const stale = await staleTypes(
      PLAYGROUNDS.map(playground => playground.name),
      types
    );
    for (const name of stale) {
      await writeFile(typesFile(name), types);
      console.log(`Wrote ${relative(ROOT, typesFile(name))}`);
    }
    console.log(
      stale.length > 0 ? `${stale.length} playground(s) updated.` : `The types of all ${PLAYGROUNDS.length} playgrounds are up to date.`
    );
  } finally {
    await mock.close();
  }
}
