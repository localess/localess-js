import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';

import type { SchemaExport, SchemaField } from '@localess/model';
import { type APIRequestContext, request } from '@playwright/test';

import { AppApi, IMAGE, LOCALESS, type LocalessServer, localessServer } from '../localess.mts';

/*
 * Schema changes from code on a space with content, start to end: the built `localess` command against a real Localess. The
 * mock answers what one request loses; here documents are written, published and read as a website does, so a step that
 * would take content off the website fails. Localess 5.4.0 and later, and what this CLI does with an older one.
 */

const ROOT = resolve(import.meta.dirname, '../..');
const CLI = join(ROOT, 'packages/cli/dist/index.mjs');
const WORK = join(ROOT, 'e2e/.platform');

/** A CLI from before Localess could refuse a push, as a project that has not updated it runs. */
const OLD_CLI = '5.1.0';

/** The last Localess that can't say what a push loses, and doesn't know `deprecated`. */
const OLD_LOCALESS = localessServer('ghcr.io/localess/localess:5.3.0', 'localess-e2e-old', 4710);

type Space = Awaited<ReturnType<AppApi['createEmptySpace']>>;
type Result = { code: number; output: string };

let context: APIRequestContext;
let api: AppApi;
let space: Space;
let cwd: string;

/** Runs a CLI in the test's directory, without a terminal to answer a question in. */
function localessOf(cli: string, { origin, id, managementToken }: Space, ...args: string[]): Promise<Result> {
  const inherited = Object.entries(process.env).filter(([name]) => !name.startsWith('LOCALESS_') && name !== 'FORCE_COLOR');
  const credentials = { LOCALESS_ORIGIN: origin, LOCALESS_SPACE: id, LOCALESS_TOKEN: managementToken };
  return new Promise(done => {
    const child = execFile(
      process.execPath,
      [cli, ...args],
      { cwd, env: { ...Object.fromEntries(inherited), CI: '1', NO_COLOR: '1', ...credentials } },
      (error, stdout, stderr) => done({ code: error ? Number(error.code ?? 1) : 0, output: `${stdout}${stderr}` })
    );
    child.stdin?.end();
  });
}

/** Runs the built CLI on `space`, checks its exit code, and answers what it printed. */
async function localess(code: number, ...args: string[]): Promise<string> {
  const result = await localessOf(CLI, space, ...args);
  assert.equal(result.code, code, `localess ${args.join(' ')} exited ${result.code}\n${result.output}`);
  return result.output;
}

const read = (file: string) => readFileSync(join(cwd, file), 'utf8');
/** The project's schemas, in `schemas.ts`. */
const code = (...schemas: SchemaExport[]) => writeFileSync(join(cwd, 'schemas.ts'), `export default ${JSON.stringify({ schemas })};\n`);

const text = (name: string, more: object = {}): SchemaField => ({ name, kind: 'text', ...more });
const blocks = (...schemas: string[]): SchemaField => ({ name: 'body', kind: 'schemas', schemas });
const page = (...fields: SchemaField[]): SchemaExport => ({ id: 'page', type: 'root', fields });
const node = (id: string, more: object = {}): SchemaExport => ({ id, type: 'node', fields: [text('text')], ...more });
const colors = (...values: object[]) => ({ id: 'colors', type: 'enum', values }) as SchemaExport;
const value = (name: string, more: object = {}) => ({ name, value: name, ...more });
const gone = (message: string) => ({ deprecated: true, deprecatedDescription: message });

let blockIds = 0;
/** A document's or block's data. */
const data = (schema: string, values: object = {}) => ({
  _id: `019b6f00-0000-7000-8000-${String(++blockIds).padStart(12, '0')}`,
  _schema: schema,
  ...values,
});

/** The names in a space's schema: its fields, or an enum's values. */
async function stored(name: string, of = space): Promise<string[] | undefined> {
  const schema = (await api.schemas(of.id)).find(it => it.name === name);
  return schema && (schema.fields?.map(it => it.name) ?? schema.values?.map(it => it.value) ?? []);
}

/** Checks what the website gets of a document: these values, `undefined` for one it must not have. */
async function serves(documentId: string, expected: Record<string, unknown>, locale?: string): Promise<void> {
  const served = await api.published(space, documentId, locale);
  assert.deepEqual(Object.fromEntries(Object.keys(expected).map(it => [it, served[it]])), expected);
}

/** Starts `server` for the tests of a suite, each with an empty space and an empty directory of its own. */
function runsOn({ command, container, origin }: LocalessServer): void {
  before(
    async () => {
      const [program, ...args] = command.split(' ');
      const server = spawn(program, args, { stdio: ['ignore', 'ignore', 'inherit'] });
      let exited = false;
      server.on('exit', () => (exited = true));
      const healthy = () => fetch(`${origin}/api/health`).then(({ ok }) => ok, () => false); // prettier-ignore
      while (!(await healthy())) {
        assert.ok(!exited, `\`${command}\` stopped`);
        await new Promise(done => setTimeout(done, 250));
      }
      context = await request.newContext();
      api = new AppApi(context, origin);
      console.log(`Localess ${await api.version()}`);
      await api.activateAdmin();
      await api.signIn();
      mkdirSync(WORK, { recursive: true });
    },
    { timeout: 300_000 }
  );

  after(async () => {
    rmSync(WORK, { recursive: true, force: true });
    await context?.dispose();
    execFileSync('docker', ['rm', '-f', container], { stdio: 'ignore' });
  });

  beforeEach(async () => {
    cwd = mkdtempSync(join(WORK, 'migration-'));
    space = await api.createEmptySpace('Migration');
  });

  afterEach(() => rmSync(cwd, { recursive: true, force: true }));
}

describe(`schema migrations on ${IMAGE}`, () => {
  runsOn(LOCALESS);

  it('renames a field in code: refused while documents hold the old one, then through `deprecated` without a loss', async () => {
    code(page(text('title'), text('teaser', { translatable: true })));
    await localess(0, 'schema', 'push', 'schemas.ts');
    const home = await api.createDocument(space.id, 'page', 'home');
    const about = await api.createDocument(space.id, 'page', 'about');
    await api.publish(space.id, home, data('page', { title: 'Home', teaser: 'Hello', teaser_i18n_de: 'Hallo' }));
    await api.publish(space.id, about, data('page', { title: 'About' }));

    // Renamed at once: nothing is written, by the push nor by its dry run.
    code(page(text('title'), text('lead', { translatable: true })));
    for (const flags of [['--dry-run'], []]) {
      const refused = await localess(1, 'schema', 'push', 'schemas.ts', ...flags);
      assert.match(refused, /page\.teaser is deleted or renamed: 1 document \(home\)/);
    }
    assert.deepEqual(await stored('page'), ['title', 'teaser']);

    // Both fields: the website keeps the old one, and the diff counts it.
    code(page(text('title'), text('lead', { translatable: true }), text('teaser', { translatable: true, ...gone('Use Lead') })));
    await localess(0, 'schema', 'push', 'schemas.ts');
    assert.match(await localess(0, 'schema', 'diff', 'schemas.ts'), /page\.teaser: 1 document left/);
    await api.publish(space.id, home, data('page', { title: 'Home', teaser: 'Hello', teaser_i18n_de: 'Hallo' }));
    await serves(home, { teaser: 'Hello', lead: undefined });
    await serves(home, { teaser: 'Hallo' }, 'de');

    // Only the default locale moved: German is still there to lose.
    await api.publish(space.id, home, data('page', { title: 'Home', lead: 'Hello', teaser_i18n_de: 'Hallo' }));
    assert.match(await localess(0, 'schema', 'diff', 'schemas.ts'), /page\.teaser: 1 document left/);

    await api.publish(space.id, home, data('page', { title: 'Home', lead: 'Hello', lead_i18n_de: 'Hallo' }));
    assert.match(await localess(0, 'schema', 'diff', 'schemas.ts'), /page\.teaser: not used any more, can be deleted/);
    code(page(text('title'), text('lead', { translatable: true })));
    await localess(0, 'schema', 'push', 'schemas.ts');
    assert.deepEqual(await stored('page'), ['title', 'lead']);
    await serves(home, { title: 'Home', lead: 'Hello', teaser: undefined });
    await serves(home, { lead: 'Hallo' }, 'de');
    assert.match(await localess(0, 'schema', 'push', 'schemas.ts'), /No schemas to create or update/);
  });

  it('replaces an enum value and a block the same way, and the push deletes the block once nothing uses it', async () => {
    const tint: SchemaField = { name: 'tint', kind: 'option', source: 'colors' };
    code(page(tint, blocks('banner')), node('banner'), colors(value('red')));
    await localess(0, 'schema', 'push', 'schemas.ts');
    const home = await api.createDocument(space.id, 'page', 'home');
    const before = data('page', { tint: 'red', body: [data('banner', { text: 'Sale' })] });
    await api.publish(space.id, home, before);

    const target = [page(tint, blocks('hero')), node('hero'), colors(value('crimson'))];
    code(...target);
    const refused = await localess(1, 'schema', 'push', 'schemas.ts');
    assert.match(refused, /page\.body no longer allows banner: 1 document \(home\)/);
    assert.match(refused, /colors no longer has the value "red": 1 document \(home\)/);
    assert.deepEqual(await stored('colors'), ['red']);

    code(
      page(tint, blocks('banner', 'hero')),
      node('banner', gone('Use Hero')),
      node('hero'),
      colors(value('red', gone('Use crimson')), value('crimson'))
    );
    await localess(0, 'schema', 'push', 'schemas.ts');
    const left = await localess(0, 'schema', 'diff', 'schemas.ts');
    assert.match(left, /banner: 1 document left, used by 1 field/);
    assert.match(left, /colors "red": 1 document left/);
    await api.publish(space.id, home, before);
    await serves(home, { tint: 'red' });

    await api.publish(space.id, home, data('page', { tint: 'crimson', body: [data('hero', { text: 'Sale' })] }));
    const moved = await localess(0, 'schema', 'diff', 'schemas.ts');
    assert.match(moved, /banner: used by 1 field/);
    assert.match(moved, /colors "red": not used any more, can be deleted/);
    await assert.rejects(api.deleteSchema(space.id, 'banner'), /409/);

    // The push takes it off the field; the schema itself goes only when asked for.
    code(...target);
    const push = await localess(0, 'schema', 'push', 'schemas.ts');
    assert.match(push, /Not in your code, kept in Localess:\n {2}banner +deprecated, not used any more\n/);
    assert.match(push, /--delete-schemas-not-in-code/);
    assert.deepEqual(await stored('banner'), ['text']);
    const deleted = await localess(0, 'schema', 'push', 'schemas.ts', '--delete-schemas-not-in-code');
    assert.match(deleted, /Created 0, updated 0, deleted 1 schemas \(3 unchanged\)/);
    assert.equal(await stored('banner'), undefined);
    await localess(0, 'schema', 'diff', 'schemas.ts');
    const served = await api.published(space, home);
    assert.equal(served['tint'], 'crimson');
    assert.equal((served['body'] as { text: string }[])[0].text, 'Sale');
  });

  it('retires a page: its documents stay and can be published, no new one is made', async () => {
    code(page(text('title')), { id: 'post', type: 'root', fields: [text('title')] });
    await localess(0, 'schema', 'push', 'schemas.ts');
    const old = await api.createDocument(space.id, 'post', 'old');

    code(page(text('title')), { id: 'post', type: 'root', fields: [text('title')], ...gone('Use Page') });
    await localess(0, 'schema', 'push', 'schemas.ts');
    await api.publish(space.id, old, data('post', { title: 'Still here' }));
    await serves(old, { title: 'Still here' });
    await assert.rejects(api.createDocument(space.id, 'post', 'new'), /409/);
    assert.match(await localess(0, 'schema', 'diff', 'schemas.ts'), /post: 1 document left/);

    // Left out of the code, the schema and its document stay.
    code(page(text('title')));
    assert.match(await localess(0, 'schema', 'push', 'schemas.ts'), /post +deprecated, 1 document left \(old\)/);
    // No option deletes it while the document is there: it could no longer be edited.
    const all = ['--delete-schemas-not-in-code', '--accept-data-loss'];
    assert.match(await localess(0, 'schema', 'push', 'schemas.ts', ...all), /Kept: post \(in use\)|post .*: kept/);
    assert.deepEqual(await stored('post'), ['title']);
    await api.publish(space.id, old, data('post', { title: 'Edited' }));
    await serves(old, { title: 'Edited' });
  });

  it('--delete-schemas-not-in-code keeps in a pipeline what is not deprecated, and deletes schemas that only use each other', async () => {
    const outer = (more: object = {}): SchemaExport => ({ id: 'outer', type: 'node', fields: [blocks('inner')], ...more });
    code(page(text('title')), outer(), node('inner'), node('press-kit'));
    await localess(0, 'schema', 'push', 'schemas.ts');

    // `outer` is not deprecated yet: nobody can say yes, so `inner`, which it names, stays with it. The dry run says so.
    code(page(text('title')), outer(), node('inner', gone('Use Hero')), node('press-kit'));
    await localess(0, 'schema', 'push', 'schemas.ts');
    code(page(text('title')));
    const kept = await localess(0, 'schema', 'push', 'schemas.ts', '--delete-schemas-not-in-code', '--dry-run');
    assert.match(kept, /inner +deprecated, used only by outer: kept/);
    assert.match(kept, /delete 0 schemas/);
    const nothing = await localess(0, 'schema', 'push', 'schemas.ts', '--delete-schemas-not-in-code');
    assert.match(nothing, /Kept: inner \(used by outer\), outer \(not deprecated\), press-kit \(not deprecated\)/);
    assert.equal((await api.schemas(space.id)).length, 4);

    code(page(text('title')), outer(gone('Use Hero')), node('inner', gone('Use Hero')), node('press-kit'));
    await localess(0, 'schema', 'push', 'schemas.ts');

    // Together with a new schema, in the one push.
    code(page(text('title')), node('hero'));
    const dry = await localess(0, 'schema', 'push', 'schemas.ts', '--delete-schemas-not-in-code', '--dry-run');
    assert.match(dry, /would create 1, update 0, delete 2 schemas \(1 unchanged\)/);
    assert.deepEqual(await stored('inner'), ['text']);
    const push = await localess(0, 'schema', 'push', 'schemas.ts', '--delete-schemas-not-in-code');
    assert.match(push, /press-kit +not used, but not deprecated: kept/);
    assert.match(push, /Created 1, updated 0, deleted 2 schemas \(1 unchanged\)/);
    assert.match(push, /Kept: press-kit \(not deprecated\)/);
    assert.deepEqual((await api.schemas(space.id)).map(it => it.name).sort(), ['hero', 'page', 'press-kit']);
  });

  it('says of a field that changes its kind what to do instead', async () => {
    code(page(text('size')));
    await localess(0, 'schema', 'push', 'schemas.ts');
    const home = await api.createDocument(space.id, 'page', 'home');
    await api.publish(space.id, home, data('page', { size: 'large' }));

    code(page({ name: 'size', kind: 'number' }));
    const refused = await localess(1, 'schema', 'push', 'schemas.ts');
    assert.match(refused, /page\.size changes from text to number.*: 1 document \(home\)/);
    assert.match(refused, /Better: keep page\.size as text with `deprecated: true`, and add a new number field for the values\./);
  });

  it('schemas made in the app: types and pulled files name what is deprecated, and a push of them changes nothing', async () => {
    await api.createSchema(space.id, 'colors', 'enum', { values: [value('red', gone('Use blue')), value('blue')] });
    await api.createSchema(space.id, 'banner', 'node', { fields: [text('text')], ...gone('Use Hero') });
    const fields = [
      text('teaser', { required: true, ...gone('Use Lead') }),
      { name: 'tint', kind: 'option', source: 'colors' },
      blocks('banner'),
    ];
    await api.createSchema(space.id, 'page', 'root', { fields });

    await localess(0, 'type', 'generate');
    const types = read('.localess/localess.d.ts');
    assert.match(types, /@deprecated Use Hero\n \*\/\nexport type Banner = /);
    assert.match(types, /Deprecated value `red`: Use blue\n \*\/\nexport type Colors = /);
    assert.match(types, /\/\*\* @deprecated Use Lead \*\/\n +teaser\?: string/);

    await localess(0, 'schema', 'pull', '--path', 'schemas');
    assert.match(await localess(0, 'schema', 'push', 'schemas/index.ts'), /No schemas to create or update/);
    assert.match(await localess(0, 'schema', 'diff', 'schemas/index.ts'), /In sync/);
  });

  it('a field a colleague added in the app is not lost to a push of older code', async () => {
    code(page(text('title')));
    await localess(0, 'schema', 'push', 'schemas.ts');
    await api.updateSchema(space.id, 'page', { fields: [text('title'), text('subtitle')] });
    const home = await api.createDocument(space.id, 'page', 'home');
    await api.publish(space.id, home, data('page', { title: 'Home', subtitle: 'Welcome' }));

    code(page(text('title'), text('lead')));
    assert.match(
      await localess(1, 'schema', 'diff', 'schemas.ts'),
      /field subtitle \(text\): in Localess, not in your code; a push deletes it/
    );
    assert.match(await localess(1, 'schema', 'push', 'schemas.ts'), /page\.subtitle is deleted or renamed: 1 document \(home\)/);
    assert.deepEqual(await stored('page'), ['title', 'subtitle']);

    code(page(text('title'), text('subtitle'), text('lead')));
    await localess(0, 'schema', 'push', 'schemas.ts');
    await api.publish(space.id, home, data('page', { title: 'Home', subtitle: 'Welcome', lead: 'Hello' }));
    await serves(home, { subtitle: 'Welcome', lead: 'Hello' });
  });

  it('staging moved its content, production did not: the same code passes one and is refused by the other', async () => {
    const production = space;
    const staging = await api.createEmptySpace('Staging');
    const on = (target: Space, ...args: string[]) => localessOf(CLI, target, 'schema', 'push', 'schemas.ts', ...args);
    const pushed = async (target: Space, ...args: string[]) => {
      const { code: exit, output } = await on(target, ...args);
      assert.equal(exit, 0, output);
    };
    const documents = new Map<Space, string>();
    code(page(text('teaser')));
    for (const target of [staging, production]) {
      await pushed(target);
      const home = await api.createDocument(target.id, 'page', 'home');
      await api.publish(target.id, home, data('page', { teaser: 'Hello' }));
      documents.set(target, home);
    }

    code(page(text('teaser', gone('Use Lead')), text('lead')));
    await pushed(staging);
    await pushed(production);
    await api.publish(staging.id, documents.get(staging)!, data('page', { lead: 'Hello' }));

    code(page(text('lead')));
    await pushed(staging);
    const refused = await on(production);
    assert.equal(refused.code, 1);
    assert.match(refused.output, /page\.teaser is deleted or renamed: 1 document \(home\)/);
    assert.deepEqual(await stored('page', production), ['teaser', 'lead']);
    await serves(documents.get(production)!, { teaser: 'Hello' });

    await api.publish(production.id, documents.get(production)!, data('page', { lead: 'Hello' }));
    await pushed(production);
    await serves(documents.get(production)!, { lead: 'Hello', teaser: undefined });
  });

  it('`--accept-data-loss` accepts the loss, which reaches the website when the document is published', async () => {
    code(page(text('title'), text('size')));
    await localess(0, 'schema', 'push', 'schemas.ts');
    const home = await api.createDocument(space.id, 'page', 'home');
    const before = data('page', { title: 'Home', size: 'large' });
    await api.publish(space.id, home, before);

    code(page(text('title')));
    await localess(0, 'schema', 'push', 'schemas.ts', '--accept-data-loss');
    await serves(home, { title: 'Home', size: 'large' });
    await api.publish(space.id, home, before);
    await serves(home, { title: 'Home', size: undefined });
  });

  it('turns translations off and on again: says that they go, then that old ones would come back', async () => {
    code(page(text('title', { translatable: true })));
    await localess(0, 'schema', 'push', 'schemas.ts');
    const home = await api.createDocument(space.id, 'page', 'home');
    await api.publish(space.id, home, data('page', { title: 'Price: 10', title_i18n_de: 'Preis: 10' }));

    code(page(text('title')));
    const refused = await localess(1, 'schema', 'push', 'schemas.ts');
    assert.match(refused, /page\.title is no longer translatable, its translations go .*: 1 document \(home\)/);
    await localess(0, 'schema', 'push', 'schemas.ts', '--accept-data-loss');
    // Written by another client than the app's editor, which would drop the translation.
    await api.publish(space.id, home, data('page', { title: 'Price: 20', title_i18n_de: 'Preis: 10' }));
    await serves(home, { title: 'Price: 20' }, 'de');

    code(page(text('title', { translatable: true })));
    const asked = await localess(1, 'schema', 'push', 'schemas.ts');
    assert.match(asked, /Old translations will come back to your website/);
    assert.match(asked, /page\.title is translatable again: 1 document \(home\)/);
    assert.match(asked, /The push brings old translations back to your website: run it in a terminal/);
    await serves(home, { title: 'Price: 20' }, 'de');
  });

  it(`a CLI of ${OLD_CLI} still pushes what loses nothing, and Localess refuses the rest`, { timeout: 120_000 }, async () => {
    // Outside the repository, whose workspaces npm would take the package from.
    const installed = mkdtempSync(join(tmpdir(), 'localess-old-cli-'));
    try {
      writeFileSync(join(installed, 'package.json'), '{}');
      execFileSync('npm', ['install', '--no-audit', '--no-fund', `@localess/cli@${OLD_CLI}`], { cwd: installed, stdio: 'ignore' });
      const old = (...args: string[]) => localessOf(join(installed, 'node_modules/@localess/cli/dist/index.mjs'), space, ...args);

      code(page(text('title'), text('teaser')));
      const created = await old('schema', 'push', 'schemas.ts');
      assert.equal(created.code, 0, created.output);
      const home = await api.createDocument(space.id, 'page', 'home');
      await api.publish(space.id, home, data('page', { title: 'Home', teaser: 'Hello' }));

      code(page(text('title'), text('lead')));
      const refused = await old('schema', 'push', 'schemas.ts');
      assert.equal(refused.code, 1, refused.output);
      // All its user sees: what is lost and where, and the way out.
      assert.match(refused.output, /Schema 'page': field 'teaser' goes, with content in 1 document: home/);
      assert.match(refused.output, /@localess\/cli 5\.4\.0/);
      assert.deepEqual(await stored('page'), ['title', 'teaser']);
      await serves(home, { teaser: 'Hello' });
    } finally {
      rmSync(installed, { recursive: true, force: true });
    }
  });
});

describe(`schema push and diff on ${OLD_LOCALESS.image}`, () => {
  runsOn(OLD_LOCALESS);

  it('pushes and pulls as before, and says that nobody checked what the website loses', async () => {
    code(page(text('title'), text('teaser')));
    await localess(0, 'schema', 'push', 'schemas.ts');
    await localess(0, 'schema', 'pull', '--path', 'schemas');
    assert.match(await localess(0, 'schema', 'diff', 'schemas/index.ts'), /In sync/);

    code(page(text('title')));
    const unknown = /This Localess can not say whether the push takes content off your website: 5\.4\.0 and later can\./;
    assert.match(await localess(1, 'schema', 'diff', 'schemas.ts'), unknown);
    assert.match(await localess(0, 'schema', 'push', 'schemas.ts'), unknown);
    assert.deepEqual(await stored('page'), ['title']);
  });

  it('refuses to push anything deprecated, which it would drop, and the diff says why it stays different', async () => {
    code(page(text('title'), text('teaser')));
    await localess(0, 'schema', 'push', 'schemas.ts');

    code(page(text('title'), text('teaser', gone('Use Title')), text('lead')));
    const dropped = /`deprecated` needs Localess 5\.4\.0 or later: this Localess would drop it from page\.teaser\./;
    assert.match(await localess(1, 'schema', 'push', 'schemas.ts'), dropped);
    assert.match(await localess(1, 'schema', 'diff', 'schemas.ts'), dropped);
    assert.deepEqual(await stored('page'), ['title', 'teaser']);
  });

  it('deletes no schema, and keeps those that are not in the code without saying what uses them', async () => {
    code(page(text('title')), node('banner'));
    await localess(0, 'schema', 'push', 'schemas.ts');

    code(page(text('title')));
    assert.match(await localess(0, 'schema', 'push', 'schemas.ts'), /1 schema only in Localess is kept/);
    const refused = await localess(1, 'schema', 'push', 'schemas.ts', '--delete-schemas-not-in-code');
    assert.match(refused, /--delete-schemas-not-in-code needs Localess 5\.4\.0 or later/);
    assert.deepEqual(await stored('banner'), ['text']);
  });
});
