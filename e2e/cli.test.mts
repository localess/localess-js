import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';

import type { SchemaExport } from '@localess/model';

import { type MockServer, type MockServerOptions, startMockServer } from './mock-server/server.mts';

/*
 * The built `localess` command against the mock's Management API. Each test runs it in a directory of its own, inside
 * this repository so that the schema files it reads and writes find `@localess/schema`.
 */

const ROOT = resolve(import.meta.dirname, '..');
const CLI = join(ROOT, 'packages/cli/dist/index.mjs');
const TSC = join(ROOT, 'node_modules/typescript/bin/tsc');
const WORK = join(import.meta.dirname, '.cli');

let server: MockServer;
let cwd: string;

type Result = { code: number; stdout: string; stderr: string };

/** Runs `args`, with `input` in a pipe that stays open, as some pipelines leave it, or without any. */
function node(args: string[], env: Record<string, string> = {}, input?: string): Promise<Result> {
  const inherited = Object.entries(process.env).filter(([name]) => !name.startsWith('LOCALESS_') && name !== 'FORCE_COLOR');
  return new Promise(done => {
    const child = execFile(
      process.execPath,
      args,
      { cwd, env: { ...Object.fromEntries(inherited), CI: '1', NO_COLOR: '1', ...env }, timeout: 30_000 },
      (error, stdout, stderr) => done({ code: error ? Number(error.code ?? 1) : 0, stdout, stderr })
    );
    if (input === undefined) child.stdin?.end();
    else child.stdin?.write(input);
  });
}

const credentials = (origin = server.origin) => ({
  LOCALESS_ORIGIN: origin,
  LOCALESS_SPACE: server.space.id,
  LOCALESS_TOKEN: server.space.managementToken,
});

/** Runs `localess` with the mock's credentials. */
const localess = (...args: string[]) => node([CLI, ...args], credentials());

/** Runs `localess`, which must succeed, and answers what it printed. */
async function succeeds(...args: string[]): Promise<string> {
  const { code, stdout, stderr } = await localess(...args);
  assert.equal(code, 0, `localess ${args.join(' ')} exited ${code}\n${stdout}${stderr}`);
  return stdout;
}

/** Type-checks `file` and what it imports, as a project with `strict` on would. */
async function typeChecks(file: string, resolution: 'bundler' | 'nodenext' = 'bundler'): Promise<void> {
  const module = resolution === 'bundler' ? 'esnext' : 'nodenext';
  const flags = ['--noEmit', '--strict', '--skipLibCheck', '--ignoreConfig', '--allowImportingTsExtensions', '--module', module];
  const { code, stdout } = await node([TSC, ...flags, '--moduleResolution', resolution, file]);
  assert.equal(code, 0, stdout);
}

const write = (file: string, content: unknown) =>
  writeFileSync(join(cwd, file), typeof content === 'string' ? content : JSON.stringify(content));
const read = (file: string) => readFileSync(join(cwd, file), 'utf8');
const readJson = (file: string) => JSON.parse(read(file)) as Record<string, unknown>;

/** An entry file for `schema push` and `schema diff`, holding `schemas` as they are. */
const writeConfig = (schemas: SchemaExport[]) => write('config.ts', `export default ${JSON.stringify({ schemas })};\n`);

const management = (path: string, init: RequestInit = {}) =>
  fetch(`${server.origin}/api/management/v1/spaces/${server.space.id}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${server.space.managementToken}`, 'content-type': 'application/json' },
  });

/** The writes the mock was asked for: `schemas/losses` and `schemas/left-out` are POSTs that only read. */
const writes = () => server.requests.filter(request => request.method === 'POST' && !/\/schemas\/(losses|left-out)$/.test(request.path));

/** The translations the CDN serves for `locale`. */
async function served(locale: string, version: 'published' | 'draft'): Promise<Record<string, string>> {
  const url = `${server.origin}/api/cdn/v1/spaces/${server.space.id}/translations/${locale}`;
  return (await (await fetch(`${url}?version=${version}&token=${server.space.previewToken}`)).json()) as Record<string, string>;
}

before(async () => {
  assert.ok(existsSync(CLI), 'build @localess/cli first: npm run build');
  mkdirSync(WORK, { recursive: true });
  server = await startMockServer();
});

after(async () => {
  await server.close();
  rmSync(WORK, { recursive: true, force: true });
});

beforeEach(() => {
  cwd = mkdtempSync(join(WORK, 'run-'));
  server.reset();
  server.clearRequests();
});

afterEach(() => {
  server.clearFaults();
});

describe('localess login', () => {
  const login = (token = server.space.managementToken, space = server.space.id) =>
    node([CLI, 'login', '--origin', server.origin, '--space', space, '--token', token]);

  it('saves credentials the next commands use, until logout', async () => {
    const { code, stdout } = await login();
    assert.equal(code, 0);
    assert.match(stdout, /Successfully logged in to space: E2E space \(e2e-space\)/);
    assert.equal(statSync(join(cwd, '.localess/credentials.json')).mode & 0o777, 0o600);
    assert.match(read('.gitignore'), /^\.localess$/m);

    assert.equal((await node([CLI, 'type', 'generate'])).code, 0);
    assert.ok(existsSync(join(cwd, '.localess/localess.d.ts')));

    assert.match((await node([CLI, 'logout'])).stdout, /Successfully logged out/);
    const loggedOut = await node([CLI, 'type', 'generate']);
    assert.equal(loggedOut.code, 1);
    assert.match(loggedOut.stderr, /Not logged in/);
  });

  it('sends the token in the Authorization header only', async () => {
    await login();
    const [request] = server.requests;
    assert.deepEqual([request.path, request.status, request.query], ['/api/management/v1/spaces/e2e-space', 200, {}]);
    assert.equal(request.headers.authorization, 'Bearer ***');
    assert.equal(request.headers['x-localess-agent'], 'Localess-CLI-Client');
  });

  it('saves nothing for a token of another type, an unknown token or another space', async () => {
    for (const attempt of [login(server.space.publicToken), login(`mgt_${'x'.repeat(38)}`), login(undefined, 'another-space')]) {
      const { code, stderr } = await attempt;
      assert.equal(code, 1);
      assert.match(stderr, /401 Unauthorized/);
      assert.match(stderr, /Login failed/);
    }
    assert.ok(!existsSync(join(cwd, '.localess')));
    assert.match((await login(server.space.publicToken)).stderr, /does not look like a Management token/);
  });
});

describe('localess and the platform version', () => {
  /** Runs commands against a mock started with `options`; the requests it got, as `METHOD path`. */
  async function against(options: MockServerOptions, run: (env: Record<string, string>) => Promise<void>): Promise<string[]> {
    const other = await startMockServer(options);
    try {
      await run(credentials(other.origin));
      return other.requests.map(request => `${request.method} ${request.path}`);
    } finally {
      await other.close();
    }
  }

  it('stops at the first answer of a Localess that is too old, before any write', async () => {
    writeConfig([{ id: 'Card', type: 'node', fields: [] } as SchemaExport]);
    write('de.json', { 'brand.new': 'Neu' });
    const requests = await against({ platformVersion: '4.9.0' }, async env => {
      assert.equal((await node([CLI, 'schema', 'push', 'config.ts'], env)).code, 1);
      assert.equal((await node([CLI, 'translation', 'push', 'de', '--path', 'de.json', '--yes'], env)).code, 1);
      assert.equal((await node([CLI, 'translation', 'diff', 'de', '--path', 'de.json'], env)).code, 2);
    });
    assert.equal(requests.length, 3);
    assert.deepEqual(
      requests.filter(request => !request.startsWith('GET ')),
      []
    );
  });

  it('reads and writes schemas with Localess 5.4.0 and later only, and translations with an older one too', async () => {
    writeConfig([{ id: 'Card', type: 'node', fields: [] } as SchemaExport]);
    const commands: [code: number, ...args: string[]][] = [
      [1, 'schema', 'push', 'config.ts'],
      [1, 'schema', 'push', 'config.ts', '--dry-run'],
      [2, 'schema', 'diff', 'config.ts'],
      [1, 'schema', 'pull', '--path', 'pulled'],
      [1, 'type', 'generate'],
    ];
    const requests = await against({ platformVersion: '5.3.0' }, async env => {
      for (const [code, ...args] of commands) {
        const result = await node([CLI, ...args], env);
        assert.equal(result.code, code, result.stderr);
        const needs = `"npx @localess/cli ${args[0]} ${args[1]}" needs Localess 5.4.0 or later, and this one is 5.3.0`;
        assert.ok(result.stderr.includes(needs), result.stderr);
      }
      assert.ok(!existsSync(join(cwd, 'pulled')));
      const { code, stderr } = await node([CLI, 'translation', 'pull', 'en', '--path', 'en.json'], env);
      assert.equal(code, 0, stderr);
    });
    assert.deepEqual(requests.slice(0, commands.length), commands.map(() => 'GET /api/management/v1/spaces/e2e-space/schemas')); // prettier-ignore
  });

  it('works with a newer major version, and with a server that names none', async () => {
    for (const platformVersion of ['6.0.0', null, 'main']) {
      const requests = await against({ platformVersion }, async env => {
        const { code, stderr } = await node([CLI, 'type', 'generate'], env);
        assert.equal(code, 0, stderr);
      });
      assert.deepEqual(requests, ['GET /api/management/v1/spaces/e2e-space/schemas']);
    }
  });

  it('says how to update the CLI when an endpoint asks for a newer one (426)', async () => {
    const requests = await against({ minimumCliVersion: '99.1.0' }, async env => {
      const { code, stderr } = await node([CLI, 'type', 'generate'], env);
      assert.equal(code, 1);
      const text = stderr.replace(/[\s│]+/g, ' ');
      assert.match(text, /This Localess needs @localess\/cli 99\.1\.0 or later\. You have \d+\.\d+\.\d+/);
      assert.match(text, /npm install --save-dev @localess\/cli@99 /);
    });
    assert.equal(requests.length, 1);
  });
});

describe('localess when the API fails', () => {
  it('tries a server error again', async () => {
    server.addFaults([{ api: 'management', path: 'schemas', status: 500, times: 1 }]);
    await succeeds('type', 'generate');
    assert.deepEqual(
      server.requests.filter(request => request.path.endsWith('/schemas')).map(request => request.status),
      [500, 200]
    );
  });

  it('does not wait for a space being imported (503 with Retry-After)', async () => {
    server.addFaults([{ api: 'management', path: 'schemas', status: 503, retryAfter: 60 }]);
    const { code, stderr } = await localess('type', 'generate');
    assert.equal(code, 1);
    assert.match(stderr, /Try again later/);
    assert.equal(server.requests.filter(request => request.path.endsWith('/schemas')).length, 1);
  });
});

describe('localess schema', () => {
  const pull = (path = 'schemas') => succeeds('schema', 'pull', '--path', path);

  it('pulls every schema into files that type-check, validate and show no difference', async () => {
    await pull();
    assert.equal(readdirSync(join(cwd, 'schemas')).length, server.space.schemas.length + 1);
    assert.match(await succeeds('schema', 'validate', 'schemas/index.ts'), /Valid: 24 schemas, 0 issues/);
    assert.match(await succeeds('schema', 'diff', 'schemas/index.ts'), /In sync/);
    assert.match(await succeeds('schema', 'push', 'schemas/index.ts'), /No schemas to create or update \(24 unchanged\)/);
    assert.deepEqual(writes(), []);

    await typeChecks('schemas/index.ts');
  });

  it('pulls files with --ts-extensions that Node.js runs, and that type-check under nodenext', async () => {
    await succeeds('schema', 'pull', '--path', 'schemas', '--ts-extensions');
    assert.match(await succeeds('schema', 'diff', 'schemas/index.ts'), /In sync/);

    write('count.ts', `import { config } from './schemas/index.ts';\nconsole.log(config.schemas.length);\n`);
    const { code, stdout, stderr } = await node(['count.ts']);
    assert.equal(code, 0, stderr);
    assert.equal(stdout.trim(), String(server.space.schemas.length));

    await typeChecks('count.ts', 'nodenext');
  });

  it('pushes a new and a changed schema, which a pull then reads back', async () => {
    await pull();
    write(
      'schemas/quote.ts',
      `import { defineField, defineSchema } from '@localess/schema';

export const Quote = defineSchema({
  id: 'quote',
  type: 'node',
  displayName: 'Quote',
  fields: [defineField({ name: 'text', kind: 'text', required: true })],
});
`
    );
    write('schemas/target.ts', read('schemas/target.ts').replace("displayName: 'Target'", "displayName: 'Link target'"));
    const index = read('schemas/index.ts').replace('schemas: [', 'schemas: [Quote, ');
    write('schemas/index.ts', index.replace(/^import/m, "import { Quote } from './quote';\nimport"));

    const diff = await localess('schema', 'diff', 'schemas/index.ts');
    assert.equal(diff.code, 1);
    assert.match(diff.stdout, /\+ quote/);
    assert.match(diff.stdout, /~ target/);

    assert.match(await succeeds('schema', 'push', 'schemas/index.ts', '--dry-run'), /would create 1, update 1 schemas \(23 unchanged\)/);
    assert.deepEqual(writes(), []);

    assert.match(await succeeds('schema', 'push', 'schemas/index.ts'), /Created 1, updated 1 schemas \(23 unchanged\)/);
    assert.equal(writes().length, 1);
    assert.match(await succeeds('schema', 'diff', 'schemas/index.ts'), /In sync/);

    await pull('again');
    assert.match(read('again/quote.ts'), /id: 'quote'/);
    assert.match(read('again/target.ts'), /displayName: 'Link target'/);
  });

  it('says what a push takes off the website, and sends it only with --accept-data-loss', async () => {
    await pull();
    const page = read('schemas/page.ts');
    const without = page.replace(/ {4}defineField\(\{(?:(?!defineField)[^])*?name: 'description'[^]*?\}\),\n/, '');
    assert.notEqual(without, page);
    write('schemas/page.ts', without);

    const warning = /Page\.description is deleted or renamed: 5 documents \(blog\/archive\/first-post, .*, home\)/;
    const preview = await localess('schema', 'push', 'schemas/index.ts', '--dry-run');
    assert.equal(preview.code, 1, preview.stderr);
    assert.match(preview.stderr, warning);
    assert.match(preview.stderr, /or with --accept-data-loss/);
    assert.equal((await localess('schema', 'push', 'schemas/index.ts', '--dry-run', '--accept-data-loss')).code, 0);

    const diff = await localess('schema', 'diff', 'schemas/index.ts');
    assert.equal(diff.code, 1);
    assert.match(
      diff.stdout,
      /- field description \(\w+\): in Localess, not in your code; a push deletes it ⚠ takes content off your website/
    );

    const asked = await localess('schema', 'push', 'schemas/index.ts');
    assert.equal(asked.code, 1);
    assert.match(asked.stderr, warning);
    assert.match(asked.stderr, /or with --accept-data-loss/);
    assert.deepEqual(writes(), []);

    const sent = await localess('schema', 'push', 'schemas/index.ts', '--accept-data-loss');
    assert.match(sent.stdout, /Created 0, updated 1 schemas/);
    assert.match(sent.stderr, warning);
  });

  it('stops at once with an open pipe for its input, and takes nothing in it for a yes', async () => {
    const remote = (await (await management('/schemas')).json()) as SchemaExport[];
    writeConfig(remote.map(it => (it.type === 'enum' ? { ...it, values: [] } : it)));
    for (const input of ['', 'y\n']) {
      const { code, stderr } = await node([CLI, 'schema', 'push', 'config.ts'], credentials(), input);
      assert.equal(code, 1, stderr);
      assert.match(stderr, /The push takes content off your website: run it in a terminal to confirm, or with --accept-data-loss\./);
    }
    assert.deepEqual(writes(), []);
  });

  it('says which option of an enum documents have chosen, and that Localess refuses a push nobody accepted', async () => {
    await pull();
    const before = (await (await management('/schemas')).json()) as SchemaExport[];
    const schemas = before.map(it => (it.type === 'enum' ? { ...it, values: [] } : it));
    const body = JSON.stringify({ schemas });
    const refused = await management('/schemas', { method: 'POST', body });
    assert.equal(refused.status, 400);
    const { message, details } = (await refused.json()) as { message: string; details: { errors: string[] } };
    assert.match(message, /accept it with @localess\/cli 5\.4\.0 or later/);
    assert.match(details.errors.join('\n'), /Schema '\w+': value '\w+' goes, chosen in \d+ documents?: /);
    assert.deepEqual(await (await management('/schemas')).json(), before);

    writeConfig(schemas);
    const sent = await localess('schema', 'push', 'config.ts', '--accept-data-loss');
    assert.equal(sent.code, 0, sent.stderr);
    assert.match(sent.stderr, /\w+ no longer has the value "\w+": \d+ documents? \(/);
  });

  it('deprecates a field without a question, and a pull reads it back', async () => {
    await pull();
    const page = read('schemas/page.ts');
    const deprecated = page.replace(/name: 'description',/, "name: 'description', deprecated: true, deprecatedDescription: 'Use content',");
    assert.notEqual(deprecated, page);
    write('schemas/page.ts', deprecated);
    await typeChecks('schemas/index.ts');

    assert.match(await succeeds('schema', 'push', 'schemas/index.ts'), /Created 0, updated 1 schemas/);
    assert.match(await succeeds('schema', 'diff', 'schemas/index.ts'), /In sync/);
    await pull('again');
    assert.match(read('again/page.ts'), /deprecated: true,\s+deprecatedDescription: 'Use content'/);
    await succeeds('type', 'generate');
    assert.match(read('.localess/localess.d.ts'), /@deprecated Use content/);

    // Off is the same as left out; required as well is refused before anything is sent.
    const settings = (text: string) => write('schemas/page.ts', deprecated.replace('deprecated: true,', text));
    settings('deprecated: true, required: false,');
    assert.match(await succeeds('schema', 'diff', 'schemas/index.ts'), /In sync/);
    settings('deprecated: true, required: true,');
    const refused = await localess('schema', 'push', 'schemas/index.ts');
    assert.equal(refused.code, 1);
    assert.match(refused.stdout + refused.stderr, /Field 'description' is deprecated and can't be required: remove `required`/);
  });

  it('deprecates a schema and an enum value, says what is left of them, and a pull reads both back', async () => {
    const gone = { deprecated: true, deprecatedDescription: 'Use another' };
    const before = (await (await management('/schemas')).json()) as SchemaExport[];
    const root = before.find(it => it.type === 'root')!;
    const colors = before.find(it => it.type === 'enum' && it.values?.length)!;
    const value = colors.type === 'enum' ? colors.values![0] : undefined;
    const schemas = before.map(it => {
      if (it.id === root.id) return { ...it, ...gone };
      return it.type === 'enum' && it.id === colors.id
        ? { ...it, values: it.values!.map((v, i) => (i === 0 ? { ...v, ...gone } : v)) }
        : it;
    });
    writeConfig(schemas);

    assert.match(await succeeds('schema', 'push', 'config.ts'), /Created 0, updated 2 schemas/);
    const diff = await succeeds('schema', 'diff', 'config.ts');
    assert.match(diff, /In sync/);
    assert.match(diff, new RegExp(`Deprecated in Localess\\n(?:.*\\n)*  ${root.id}: \\d+ documents? left`));
    assert.match(diff, new RegExp(`${colors.id} "${value!.value}": (\\d+ documents? left|not used any more, can be deleted)`));

    await pull();
    await typeChecks('schemas/index.ts');
    assert.match(await succeeds('schema', 'diff', 'schemas/index.ts'), /In sync/);
    await succeeds('type', 'generate');
    assert.match(read('.localess/localess.d.ts'), /@deprecated Use another/);
    assert.match(read('.localess/localess.d.ts'), new RegExp(`Deprecated value \`${value!.value}\`: Use another`));
  });

  it('keeps the schemas the code leaves out', async () => {
    writeConfig([{ id: 'quote', type: 'node', fields: [{ name: 'text', kind: 'text' }] }]);
    const { stdout, stderr } = await localess('schema', 'push', 'config.ts');
    assert.match(stdout, /Created 1, updated 0 schemas \(0 unchanged\)/);
    assert.match(stderr, /Not in your code, kept in Localess:/);
    // Its documents, and the blocks they hold.
    assert.match(stderr, /\n {2}Page +\d+ documents? \(/);
    assert.match(stderr, /\n {2}Button +\d+ documents? \(.*used by /);
    assert.equal(((await (await management('/schemas')).json()) as unknown[]).length, 25);
  });

  it('deletes with --delete-schemas-not-in-code what is deprecated and unused, also with nothing else to push', async () => {
    const before = (await (await management('/schemas')).json()) as SchemaExport[];
    const node = (id: string, more: object = {}) =>
      ({ id, type: 'node', fields: [{ name: 'text', kind: 'text' }], ...more }) as SchemaExport;
    const nested: Partial<SchemaExport> = { deprecated: true, fields: [{ name: 'inner', kind: 'schema', schemas: ['old-inner'] }] };
    writeConfig([node('old-inner', { deprecated: true }), node('old-outer', nested), node('press-kit'), ...before]);
    await succeeds('schema', 'push', 'config.ts');
    server.requests.length = 0;

    // All but `Page`, which documents need; no button on it any more that the code would miss.
    writeConfig(before.filter(it => it.id !== 'Page'));
    const names = async () => ((await (await management('/schemas')).json()) as SchemaExport[]).map(it => it.id);
    const preview = await localess('schema', 'push', 'config.ts', '--delete-schemas-not-in-code', '--dry-run');
    assert.equal(preview.code, 0, preview.stderr);
    assert.match(preview.stdout, /would create 0, update 0, delete 2 schemas \(23 unchanged\)/);
    assert.deepEqual(writes(), []);

    const { code, stdout, stderr } = await localess('schema', 'push', 'config.ts', '--delete-schemas-not-in-code', '--accept-data-loss');
    assert.equal(code, 0, stderr);
    // Used by each other alone.
    assert.match(stderr, /old-inner +deprecated, used only by old-outer: will be deleted/);
    assert.match(stderr, /old-outer +deprecated, not used any more: will be deleted/);
    assert.match(stderr, /press-kit +not used, but not deprecated: kept/);
    assert.match(stderr, /Page +\d+ documents? \(.*: kept/);
    assert.match(stdout, /Created 0, updated 0, deleted 2 schemas \(23 unchanged\)/);
    assert.match(stdout, /Kept: Page \(in use\), press-kit \(not deprecated\)/);
    assert.deepEqual((await names()).sort(), [...before.map(it => it.id), 'press-kit'].sort());

    const again = await succeeds('schema', 'push', 'config.ts', '--delete-schemas-not-in-code');
    assert.match(again, /No schemas to create, update or delete \(23 unchanged\)/);
  });

  it('pushes the schema playground, a field of every kind and its constraints, into an empty space', async () => {
    const playground = join(ROOT, 'playgrounds/schema');
    const { code, stdout } = await node([TSC, '--noEmit', '--project', playground]);
    assert.equal(code, 0, stdout);

    const entry = join(playground, 'src/schemas/index.ts');
    const empty = await startMockServer({ space: { ...server.space, schemas: [] } });
    try {
      const push = await node([CLI, 'schema', 'push', entry], credentials(empty.origin));
      assert.match(push.stdout, /Created 7, updated 0 schemas \(0 unchanged\)/, push.stderr);
      assert.match((await node([CLI, 'schema', 'diff', entry], credentials(empty.origin))).stdout, /In sync/);
    } finally {
      await empty.close();
    }
  });

  /** Pushes that pass `validate()` and that only the space's own schemas make wrong. */
  const refusedByTheSpace: Record<string, SchemaExport[]> = {
    'a type change': [{ id: 'Button', type: 'root' }],
    'a taken type name': [{ id: 'button', type: 'node' }],
    'a type name that differs only in case': [{ id: 'Richtext', type: 'node' }],
    'several at once': [
      { id: 'Target', type: 'node' },
      { id: 'colour', type: 'node' },
      { id: 'teaserCard', type: 'node' },
    ],
  };
  for (const [name, schemas] of Object.entries(refusedByTheSpace)) {
    it(`refuses ${name} before sending, with the words of the platform`, async () => {
      writeConfig(schemas);
      const { code, stderr } = await localess('schema', 'push', 'config.ts');
      assert.equal(code, 1);
      assert.deepEqual(writes(), []);

      const answer = await management('/schemas', { method: 'POST', body: JSON.stringify({ schemas }) });
      const { details } = (await answer.json()) as { details: { errors: string[] } };
      assert.deepEqual(
        stderr.split('\n').filter(line => line.startsWith("Schema '")),
        details.errors
      );
    });
  }

  /** Pushes that are wrong in themselves: the platform refuses each, so `validate()` must too. */
  const text = { name: 'text', kind: 'text' } as const;
  const refusedInThemselves: Record<string, SchemaExport[]> = {
    'an id with a space': [{ id: 'my quote', type: 'node' }],
    'an id one character long': [{ id: 'q', type: 'node' }],
    'the reserved prefix': [{ id: 'localess-quote', type: 'node' }],
    'two ids with one type name': [
      { id: 'my-quote', type: 'node' },
      { id: 'MyQuote', type: 'node' },
    ],
    'two type names that differ only in case': [
      { id: 'my-quote', type: 'node' },
      { id: 'myquote', type: 'node' },
    ],
    'a display name too long': [{ id: 'quote', type: 'node', displayName: 'x'.repeat(51) }],
    'a display name with a space after it': [{ id: 'quote', type: 'node', displayName: 'Quote ' }],
    'a label with a space': [{ id: 'quote', type: 'node', labels: ['two words'] }],
    'a field name with a capital first': [{ id: 'quote', type: 'node', fields: [{ ...text, name: 'Text' }] }],
    'a reserved field name': [{ id: 'quote', type: 'node', fields: [{ ...text, name: '_id' }] }],
    'a field name twice': [{ id: 'quote', type: 'node', fields: [text, text] }],
    'a range no value fits': [{ id: 'quote', type: 'node', fields: [{ ...text, minLength: 5, maxLength: 2 }] }],
    'a list that takes fewer than it needs': [
      { id: 'quote', type: 'node', fields: [{ name: 'images', kind: 'assets', minValues: 3, maxValues: 1 }] },
    ],
    'a limit that is no date': [{ id: 'quote', type: 'node', fields: [{ name: 'day', kind: 'date', minDate: '2026-02-30' }] }],
    'an earliest date after the latest': [
      { id: 'quote', type: 'node', fields: [{ name: 'day', kind: 'date', minDate: '2026-02-01', maxDate: '2026-01-31' }] },
    ],
    'an empty date limit': [{ id: 'quote', type: 'node', fields: [{ name: 'day', kind: 'date', minDate: '' }] }],
    'a preview field that is not there': [{ id: 'quote', type: 'node', previewField: 'title', fields: [text] }],
    'a preview field of a kind without a preview': [
      { id: 'quote', type: 'node', previewField: 'image', fields: [{ name: 'image', kind: 'asset' }] },
    ],
    'a blocks field that allows no schema': [{ id: 'quote', type: 'node', fields: [{ name: 'blocks', kind: 'schemas' }] }],
    'a block that does not exist': [{ id: 'quote', type: 'node', fields: [{ name: 'block', kind: 'schema', schemas: ['nowhere'] }] }],
    'an enum value twice': [
      {
        id: 'sizes',
        type: 'enum',
        values: [
          { name: 'Small', value: 'small' },
          { name: 'Little', value: 'small' },
        ],
      },
    ],
    'an enum value with a space': [{ id: 'sizes', type: 'enum', values: [{ name: 'Small', value: 'very small' }] }],
  };
  it('refuses in validate() what the platform refuses', async () => {
    for (const [name, schemas] of Object.entries(refusedInThemselves)) {
      const answer = await management('/schemas', { method: 'POST', body: JSON.stringify({ schemas }) });
      assert.equal(answer.status, 400, `the platform takes ${name}`);
    }
    const results = await Promise.all(
      Object.entries(refusedInThemselves).map(async ([name, schemas], index) => {
        const file = `refused-${index}.ts`;
        write(file, `export default ${JSON.stringify({ schemas })};\n`);
        const { code, stdout, stderr } = await localess('schema', 'validate', file);
        return { name, refused: code === 1 && /^ERROR (schema|field|enum)\//m.test(stdout + stderr) };
      })
    );
    assert.deepEqual(
      results.filter(({ refused }) => !refused),
      []
    );
  });
});

describe('localess type generate', () => {
  it('writes types that the content fixtures fit', async () => {
    assert.match(await succeeds('type', 'generate', '--path', 'localess.d.ts'), /Types for 24 schemas written to localess\.d\.ts/);
    write(
      'check.mts',
      `import type * as fixture from '../../mock-server/fixtures/schemas.mts';
import type * as generated from './localess.d.ts';

type Fits<T extends U, U> = T;
type Of<T, Name extends string> = Omit<T, '_schema'> & { _schema: Name };

export type Checks = [
  Fits<fixture.Button, generated.Button>,
  Fits<Omit<fixture.Page, 'blocks'>, Omit<generated.Page, 'blocks'>>,
  Fits<fixture.TeaserCard, generated.TeaserCard>,
  Fits<fixture.RichTextPage, generated.RichTextPage>,
  Fits<fixture.Target, generated.Target>,
  Fits<fixture.TargetRef, generated.Targetref>,
  Fits<Of<fixture.Card, 'card'>, generated.Card>,
  // @ts-expect-error a schema's name is part of its type
  Fits<Of<fixture.Card, 'cardplain'>, generated.Card>,
  // @ts-expect-error a Page is no Button
  Fits<fixture.Page, generated.Button>,
];
export const page: generated.LocalessContentData = {
  _id: '1',
  _schema: 'Page',
  blocks: [{ _id: '2', _schema: 'teaser-card', title: 'Title', text: 'Text' }],
};
export const colours: generated.Colour[] = ['red', 'green', 'blue'];
`
    );
    await typeChecks('check.mts');
  });
});

describe('localess translation', () => {
  const pull = (locale: string, ...options: string[]) => succeeds('translation', 'pull', locale, '--path', `${locale}.json`, ...options);
  const push = (locale: string, ...options: string[]) => localess('translation', 'push', locale, '--path', `${locale}.json`, ...options);

  it('pulls a locale, flat or nested, that then shows no difference', async () => {
    for (const format of ['flat', 'nested']) {
      await pull('de', '--format', format);
      const locale = format === 'flat' ? readJson('de.json')['locale.de'] : (readJson('de.json').locale as Record<string, string>).de;
      assert.equal(locale, 'Deutsch (draft)');
      assert.match(await succeeds('translation', 'diff', 'de', '--path', 'de.json', '--format', format), /In sync/);
    }
  });

  it('adds new keys, which the CDN serves as drafts, the other locales falling back to the default one', async () => {
    await pull('en');
    write('en.json', { ...readJson('en.json'), bye: 'Bye', hello: 'Changed too' });

    const diff = await localess('translation', 'diff', 'en', '--path', 'en.json');
    assert.equal(diff.code, 1);
    assert.match(diff.stdout, /\+ bye/);

    assert.match((await push('en', '--dry-run')).stdout, /would add 1 translation in locale "en"/);
    assert.deepEqual(writes(), []);

    const { code, stdout } = await push('en');
    assert.equal(code, 0);
    assert.match(stdout, /1 key created/);
    assert.equal((await served('en', 'draft')).bye, 'Bye');
    assert.equal((await served('de', 'draft')).bye, 'Bye');
    assert.equal((await served('en', 'draft')).hello, 'Hello', 'add-missing leaves existing keys alone');
    assert.ok(!('bye' in (await served('en', 'published'))), 'a push publishes nothing');
    assert.ok(!('bye' in ((await (await management('/translations/de')).json()) as object)), 'de stores no value');
  });

  it('updates changed values with --yes, and asks without it', async () => {
    await pull('de');
    write('de.json', { ...readJson('de.json'), hello: 'Moin', unknown: 'Neu' });

    const asked = await push('de', '--type', 'update-existing');
    assert.equal(asked.code, 1);
    assert.match(asked.stderr, /Nothing was sent: run it in a terminal to confirm, or with --yes/);
    assert.deepEqual(writes(), []);

    const { code, stdout } = await push('de', '--type', 'update-existing', '--yes');
    assert.equal(code, 0);
    assert.match(stdout, /1 key updated/);
    assert.equal((await served('de', 'draft')).hello, 'Moin');
    assert.equal((await served('en', 'draft')).hello, 'Hello');
    assert.ok(!('unknown' in (await served('de', 'draft'))));
  });

  it("deletes keys in every locale, from the default locale's file only", async () => {
    await pull('en');
    await pull('de');
    for (const locale of ['en', 'de']) {
      const values = readJson(`${locale}.json`);
      delete values.car;
      write(`${locale}.json`, values);
    }

    const other = await push('de', '--type', 'delete-missing-key', '--yes');
    assert.equal(other.code, 1);
    assert.match(other.stderr, /run it with "en"/);
    assert.deepEqual(writes(), []);

    const { code, stdout } = await push('en', '--type', 'delete-missing-key', '--yes');
    assert.equal(code, 0);
    assert.match(stdout, /1 key deleted/);
    for (const locale of ['en', 'de']) assert.ok(!('car' in (await served(locale, 'draft'))), locale);
    assert.equal((await served('de', 'published')).car, 'Auto');
  });

  it('explains a locale the space does not have', async () => {
    const pulled = await localess('translation', 'pull', 'it', '--path', 'it.json');
    assert.equal(pulled.code, 1);
    assert.match(pulled.stderr, /Locale it is not in space locales/);
    write('it.json', { ciao: 'Ciao' });
    const pushed = await push('it');
    assert.equal(pushed.code, 1);
    assert.match(pushed.stderr, /Its locales: en, de, ro, ru, fr, es/);
  });

  it('refuses keys Localess refuses', async () => {
    const values = { '1st': 'One', 'ends-': 'Two', fine: 'Three' };
    write('en.json', values);
    const { code, stderr } = await push('en');
    assert.equal(code, 1);
    assert.deepEqual(writes(), []);

    const answer = await management('/translations/en/create', { method: 'POST', body: JSON.stringify({ values }) });
    const { details } = (await answer.json()) as { details: { keys: string[] } };
    assert.deepEqual(details.keys, ['1st', 'ends-']);
    assert.match(stderr, new RegExp(`Invalid translation keys: ${details.keys.join(', ')}\\.`));
  });
});
