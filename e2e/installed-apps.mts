/**
 * Packs the packages, installs them in the small apps of `e2e/installed/`, the way a user's project gets them, and builds
 * and starts each app against the mock Localess API. A browser-only app, which has no `start` script, is built only: its
 * page would need a browser.
 *
 * The playgrounds use the packages through workspace links, inside a repository whose `node_modules` holds everything. So
 * they cannot show what fails only once a package is installed: a dependency it does not declare, a `postinstall` that
 * needs configuration, or a bundler that treats a file in `node_modules` differently from a linked one. Here the app is in
 * a temporary folder outside the repository, and pnpm lets each package reach only what it declares (`hoist: false`).
 *
 * Usage, after `npm run build`: `node e2e/installed-apps.mts [--only nuxt] [--verbose] [--keep]`
 */
import { type ChildProcess, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { type AddressInfo, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { parseArgs, stripVTControlCharacters } from 'node:util';

import { type MockServer, startMockServer } from './mock-server/server.mts';
import { ROOT } from './playgrounds.mts';

/** Pinned, so a new pnpm release does not change what this checks. */
const PNPM = 'pnpm@12.16.1';
const APPS_DIR = join(import.meta.dirname, 'installed');
const STEP_TIMEOUT_MS = 5 * 60_000;

/**
 * What the home page must hold, comments left out: the title and the rich text of the mock's `home` document, rendered by
 * the app's own component. Rich text matters: a bundler drops what a page does not use, and with it a missing package.
 */
const PAGE_TEXTS = ['>Hello World</h1>', '<strong>Bold</strong>'];

/**
 * The first line of the configuration message a build prints, which Astro and a CI log put a prefix before: the only line
 * that may name one of our packages.
 */
const CONFIG_MESSAGE = /\[Localess\] @localess\/[a-z-]+ \d/;

type Manifest = { name: string; version: string; dependencies?: Record<string, string> };

const { values } = parseArgs({
  options: {
    only: { type: 'string' },
    verbose: { type: 'boolean', default: false },
    keep: { type: 'boolean', default: false },
  },
});

/** The environment without what this shell sets for Localess, Nuxt or npm: a fresh clone or a CI job has none of it. */
function cleanEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  const inherited = Object.entries(process.env).filter(([name]) => !/^((VITE_)?LOCALESS_|NUXT_|NITRO_|npm_)/i.test(name));
  return { ...Object.fromEntries(inherited), NEXT_TELEMETRY_DISABLED: '1', NUXT_TELEMETRY_DISABLED: '1', ...extra };
}

/** Runs a command and returns what it printed. Throws with the end of it when the command fails. */
async function run(cwd: string, command: string[], env = cleanEnv()): Promise<string> {
  const child = spawn(command[0], command.slice(1), { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], timeout: STEP_TIMEOUT_MS });
  const output = collect(child);
  const code = await new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  if (code !== 0) throw new Error(`\`${command.join(' ')}\` failed (${code}):\n${output().trimEnd().split('\n').slice(-40).join('\n')}`);
  return output();
}

function collect(child: ChildProcess): () => string {
  let output = '';
  const add = (chunk: Buffer) => {
    output += chunk;
    if (values.verbose) process.stdout.write(chunk);
  };
  child.stdout?.on('data', add);
  child.stderr?.on('data', add);
  return () => stripVTControlCharacters(output);
}

function readManifest(dir: string): Manifest {
  return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf-8')) as Manifest;
}

/** The directory npm publishes a package from: ng-packagr's output for `@localess/angular`. */
function publishDir(name: string): string {
  const dir = join(ROOT, 'packages', name.replace('@localess/', ''));
  return existsSync(join(dir, 'ng-package.json')) ? join(dir, 'dist') : dir;
}

const localessDependencies = (manifest: Manifest) => Object.keys(manifest.dependencies ?? {}).filter(name => name.startsWith('@localess/'));

/** Packs the packages an app depends on, and those they depend on, and returns the tarball of each. */
async function packFor(app: Manifest, into: string): Promise<Record<string, string>> {
  const names = new Set(localessDependencies(app));
  for (const name of names) for (const dependency of localessDependencies(readManifest(publishDir(name)))) names.add(dependency);
  const tarballs = await Promise.all(
    [...names].map(async name => {
      await run(publishDir(name), ['npm', 'pack', '--ignore-scripts', '--pack-destination', into]);
      const file = `${name.replace('@', '').replace('/', '-')}-${readManifest(publishDir(name)).version}.tgz`;
      return [name, `file:${join(into, file)}`];
    })
  );
  return Object.fromEntries(tarballs) as Record<string, string>;
}

/**
 * Points every `@localess/*` dependency, the app's and the packages' own, to its tarball. No dependency's install script
 * runs: the app does not need them, and its other packages are the latest their ranges allow, not locked ones.
 */
function useTarballs(dir: string, tarballs: Record<string, string>): void {
  const manifest = readManifest(dir);
  for (const name of localessDependencies(manifest)) manifest.dependencies![name] = tarballs[name];
  writeFileSync(join(dir, 'package.json'), JSON.stringify(manifest, null, 2));
  const settings = { packages: ['.'], overrides: tarballs, hoist: false, strictDepBuilds: false };
  writeFileSync(join(dir, 'pnpm-workspace.yaml'), JSON.stringify(settings, null, 2));
}

/** A setting of the configuration message marked as a likely mistake, such as `  Components      ⚠ none found`. */
const CONFIG_MISTAKE = /^\s*[A-Z][A-Za-z ]+ {2,}.*⚠/;

/** The lines of a build's output that warn a user about our packages: any that names one, and the configuration message's `⚠`. */
function localessWarnings(output: string): string[] {
  return output.split('\n').filter(line => (line.includes('@localess/') && !CONFIG_MESSAGE.test(line)) || CONFIG_MISTAKE.test(line));
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

/** Starts the built app, with its binaries on the `PATH` as `npm start` has them, asks for its home page, and stops it. */
async function checkPage(dir: string, start: string, env: Record<string, string>): Promise<void> {
  const port = await freePort();
  const [program, ...args] = start.split(' ');
  const path = [join(dir, 'node_modules/.bin'), process.env.PATH].join(delimiter);
  const child = spawn(program, args, {
    cwd: dir,
    env: cleanEnv({ ...env, PATH: path, PORT: String(port) }),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const output = collect(child);
  const exited = new Promise<void>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', () => resolve());
  });
  exited.catch(() => undefined);
  try {
    const deadline = Date.now() + 30_000;
    let response: Response | undefined;
    while (!response && child.exitCode === null && Date.now() < deadline) {
      response = await fetch(`http://localhost:${port}/`).catch(() => undefined);
      if (!response) await new Promise(resolve => setTimeout(resolve, 200));
    }
    const html = (await response?.text())?.replace(/<!--.*?-->/gs, '') ?? '';
    const missing = PAGE_TEXTS.filter(text => !html.includes(text));
    if (response?.status !== 200 || missing.length > 0) {
      throw new Error(
        `the built app answered ${response?.status ?? 'nothing'} without \`${missing.join('`, `')}\`:\n${output().slice(-2000)}`
      );
    }
  } finally {
    child.kill();
    await exited;
  }
}

async function checkApp(name: string, mock: MockServer): Promise<string[]> {
  const work = mkdtempSync(join(tmpdir(), `localess-installed-${name}-`));
  const dir = join(work, 'app');
  const env = {
    LOCALESS_ORIGIN: mock.origin,
    LOCALESS_SPACE_ID: mock.space.id,
    LOCALESS_API_TOKEN: mock.space.publicToken,
    VITE_LOCALESS_ORIGIN: mock.origin,
    VITE_LOCALESS_SPACE_ID: mock.space.id,
    VITE_LOCALESS_PUBLIC_TOKEN: mock.space.publicToken,
  };
  const timings: string[] = [];
  const step = async <T,>(label: string, action: () => Promise<T>): Promise<T> => {
    const started = performance.now();
    const result = await action().catch((error: Error) => {
      throw new Error(`${label}: ${error.message}`);
    });
    timings.push(`${label} ${((performance.now() - started) / 1000).toFixed(1)}s`);
    return result;
  };
  try {
    cpSync(join(APPS_DIR, name), dir, { recursive: true });
    const { scripts } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf-8')) as { scripts: Record<string, string> };
    useTarballs(dir, await step('pack', () => packFor(readManifest(dir), work)));
    await step('install without configuration', () => run(dir, ['npx', '--yes', PNPM, 'install', '--no-frozen-lockfile']));
    if (scripts.typecheck) await step('typecheck', () => run(dir, ['npm', 'run', 'typecheck'], cleanEnv(env)));
    await step('build', async () => {
      const warnings = localessWarnings(await run(dir, ['npm', 'run', 'build'], cleanEnv(env)));
      if (warnings.length > 0) throw new Error(`it warns about our packages:\n${warnings.join('\n')}`);
    });
    if (scripts.start) await step('page', () => checkPage(dir, scripts.start, env));
    return timings;
  } finally {
    if (values.keep) console.log(`     kept in ${work}`);
    else rmSync(work, { recursive: true, force: true });
  }
}

const apps = readdirSync(APPS_DIR).filter(name => !values.only || values.only.split(',').includes(name));
if (apps.length === 0) throw new Error(`No app of e2e/installed/ is named "${values.only}".`);

const mock = await startMockServer();
let failed = 0;
for (const name of apps) {
  try {
    console.log(`ok   ${name} (${(await checkApp(name, mock)).join(', ')})`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${name}: ${(error as Error).message}`);
  }
}
await mock.close();
if (failed > 0) process.exit(1);
console.log(
  `\n${apps.length} app(s) installed the packed packages, built without a warning about them, and rendered a page unless browser-only.`
);
