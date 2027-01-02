import { spawn } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';

import { ORIGIN, type Space } from '../localess.mts';
import { space as mockSpace } from '../mock-server/fixtures/space.mts';
import { type Playground, playgroundEnv, resolveProgram, ROOT } from '../playgrounds.mts';
import { startStaticServer } from '../static-server.mts';

const MOCK_ORIGIN = 'http://127.0.0.1:4400';

/** Where the server-rendered playgrounds' builds are, whichever of them a playground has. */
const BUILDS = ['.next', '.output', '.svelte-kit', 'build', 'dist'];

/** What the server of a build does not need: the modules, linked instead, and the caches of the build and the dev server. */
const NOT_COPIED = /^(node_modules|\.next\/(cache|dev)|\.angular|\.nuxt|\.tanstack)$/;

const START_TIMEOUT = 30_000;

/** A running site, and how to stop it. */
export type Site = { url: string; stop: () => Promise<void> };

function filesOf(dir: string, extensions: RegExp): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter(path => extensions.test(path) && !path.split('/').includes('node_modules'))
    .map(path => join(dir, path))
    .filter(path => statSync(path).isFile());
}

/**
 * Nitro (Nuxt, Analog) writes the size of each public file into its server and answers with that length, so a file that got
 * longer would arrive cut off. Writes the new sizes, `[file name, old size, new size]`, into the server.
 */
function updateNitroSizes(dirs: string[], sizes: [string, number, number][]): void {
  for (const file of dirs.flatMap(dir => filesOf(dir, /\/server\/.*\.mjs$/))) {
    const before = readFileSync(file, 'utf8');
    const after = sizes.reduce((text, [name, old, size]) => {
      const entry = new RegExp(`("size": )${old}(,\\s*"path": "[^"]*/${RegExp.escape(name)}")`, 'g');
      return text.replace(entry, `$1${size}$2`);
    }, before);
    if (after !== before) writeFileSync(file, after);
  }
}

/**
 * Makes the copied build in `dirs` read `space` with `token`, instead of the mock's space: a build holds its origin, space and
 * token as they were written, so they are replaced in its files. Throws when one is not there.
 */
function pointToSpace(name: string, dirs: string[], space: Space, token: 'publicToken' | 'previewToken'): void {
  const values: [string, string][] = [
    [MOCK_ORIGIN, ORIGIN],
    [mockSpace[token], space[token]],
    [mockSpace.id, space.id],
  ];
  const missing = new Set(values.map(([mock]) => mock));
  const sizes: [string, number, number][] = [];
  for (const file of dirs.flatMap(dir => filesOf(dir, /\.([cm]?js|html|json)$/))) {
    const before = readFileSync(file, 'utf8');
    let after = before;
    for (const [mock, real] of values) {
      if (!after.includes(mock)) continue;
      missing.delete(mock);
      after = after.replaceAll(mock, real);
    }
    if (after === before) continue;
    writeFileSync(file, after);
    sizes.push([basename(file), Buffer.byteLength(before), Buffer.byteLength(after)]);
  }
  if (missing.size > 0)
    throw new Error(`The build of ${name} does not hold ${[...missing].join(', ')}: run npm run test:playgrounds first`);
  updateNitroSizes(dirs, sizes);
}

/** Serves a browser-only playground's build, as an SPA host does. It reads published content, with the Public token. */
async function startSpa({ name, spa }: Playground, space: Space, dir: string, port: number): Promise<Site> {
  if (!spa) throw new Error(`${name} is not a browser-only app`);
  cpSync(join(ROOT, 'playgrounds', name, spa.dir), dir, { recursive: true });
  pointToSpace(name, [dir], space, 'publicToken');
  const server = await startStaticServer(dir, port, { fallback: spa.fallback });
  const stop = () =>
    new Promise<void>(resolve => {
      server.closeAllConnections();
      server.close(() => resolve());
    });
  return { url: `http://localhost:${port}`, stop };
}

/**
 * Starts a server-rendered playground's own server as its preview deployment, the one editors open: it reads drafts, with the
 * Preview token. `dir` is in the repository, so the server finds the modules hoisted to its root.
 */
async function startServer(playground: Playground, space: Space, dir: string, port: number): Promise<Site> {
  const { name, preview, serve } = playground;
  if (!serve || !preview) throw new Error(`${name} has no server with a preview mode`);
  const source = join(ROOT, 'playgrounds', name);
  cpSync(source, dir, { recursive: true, filter: path => !NOT_COPIED.test(relative(source, path)) });
  if (existsSync(join(source, 'node_modules'))) symlinkSync(join(source, 'node_modules'), join(dir, 'node_modules'));
  const builds = BUILDS.map(build => join(dir, build)).filter(build => existsSync(build));
  pointToSpace(name, builds, space, 'previewToken');

  const [program, ...args] = serve.map(part => part.replaceAll('{port}', String(port)));
  const env = { ...playgroundEnv(), ...preview, PORT: String(port) };
  const server = spawn(resolveProgram(source, program), args, { cwd: dir, env });
  let output = '';
  server.stdout.on('data', chunk => (output += chunk));
  server.stderr.on('data', chunk => (output += chunk));
  const exited = new Promise<void>(resolve => {
    server.once('exit', () => resolve());
    server.once('error', error => {
      output += error.message;
      resolve();
    });
  });
  let running = true;
  void exited.then(() => (running = false));
  const stop = async () => {
    server.kill('SIGTERM');
    const killed = setTimeout(() => server.kill('SIGKILL'), 5000);
    await exited;
    clearTimeout(killed);
  };

  const url = `http://localhost:${port}`;
  const deadline = Date.now() + START_TIMEOUT;
  while (running && Date.now() < deadline) {
    const answer = await fetch(`${url}/en/fields/translated`).catch(() => undefined);
    if (answer?.ok) return { url, stop };
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  await stop();
  throw new Error(`${name} did not show the document on ${url}:\n${output.slice(-3000)}`);
}

/** Serves a playground's build on `port`, for `space`, from a copy in `dir`. */
export function startSite(playground: Playground, space: Space, dir: string, port: number): Promise<Site> {
  return (playground.spa ? startSpa : startServer)(playground, space, dir, port);
}
