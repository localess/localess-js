import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readdir, readFile, rm } from 'node:fs/promises';
import { type AddressInfo, createServer } from 'node:net';
import { extname, join, relative } from 'node:path';
import { parseArgs } from 'node:util';

import { helloWorldPost } from './mock-server/fixtures/blog.mts';
import { plain } from './mock-server/fixtures/fields.mts';
import { ANY_SECRET_TOKEN, ANY_TOKEN, space } from './mock-server/fixtures/space.mts';
import { type Fault, type RecordedRequest, startMockServer } from './mock-server/server.mts';
import { contentProblems, LOCALES, MISSING_DRAFT_PATHS, MISSING_PATHS, pageChecks, type Version } from './page-checks.mts';
import { generateTypes, staleTypes } from './playground-types.mts';
import { type Blocks, type Playground, playgroundEnv, PLAYGROUNDS, resolveProgram } from './playgrounds.mts';

const SERVER_CODE = new Set(['.js', '.mjs', '.cjs', '.map', '.json']);

const MOCK_PORT = 4400;

const { values } = parseArgs({
  options: {
    only: { type: 'string' },
    'no-build': { type: 'boolean', default: false },
    'no-serve': { type: 'boolean', default: false },
    'no-typecheck': { type: 'boolean', default: false },
    'no-lint': { type: 'boolean', default: false },
    faults: { type: 'boolean', default: false },
    verbose: { type: 'boolean', default: false },
  },
});

const root = join(import.meta.dirname, '..');
const only = values.only?.split(',').map(name => name.trim());
const unknown = only?.filter(name => !PLAYGROUNDS.some(playground => playground.name === name)) ?? [];
if (unknown.length > 0) {
  console.error(`Unknown playground(s): ${unknown.join(', ')}. Known: ${PLAYGROUNDS.map(playground => playground.name).join(', ')}`);
  process.exit(2);
}
const selected = PLAYGROUNDS.filter(playground => !only || only.includes(playground.name));

async function* files(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (entry.isFile()) yield path;
  }
}

function runScript(dir: string, script: string, env: NodeJS.ProcessEnv = {}): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('npm', ['run', script], { cwd: dir, env: { ...playgroundEnv(), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    const collect = (chunk: Buffer) => {
      output += chunk;
      if (values.verbose) process.stdout.write(chunk);
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.once('error', reject);
    child.once('close', code => resolve({ code, output }));
  });
}

/**
 * What is wrong with a browser-only app's build: it read Localess, which only the browser does, it has no fallback file,
 * or no file a browser loads holds the Public token, so its pages cannot read Localess either.
 */
async function spaProblems(
  dir: string,
  spa: NonNullable<Playground['spa']>,
  buildRequests: number,
  publicToken: string
): Promise<string[]> {
  const problems: string[] = [];
  if (buildRequests > 0) problems.push(`the build read Localess ${buildRequests} time(s): a browser-only app reads it in the browser only`);
  if (!existsSync(join(dir, spa.dir, spa.fallback)))
    problems.push(`${join(spa.dir, spa.fallback)}, the fallback for every path, is missing`);
  let holder: string | undefined;
  for await (const file of files(join(dir, spa.dir))) {
    if ((await readFile(file)).includes(publicToken)) {
      holder = file;
      break;
    }
  }
  if (!holder) problems.push(`no file in ${spa.dir} holds the Public token, which the browser reads Localess with`);
  return problems;
}

/** The tokens a browser must not be given: any, or the secret ones for a browser-only app, which reads with a Public token. */
const forbiddenToken = (playground: Playground) => (playground.spa ? ANY_SECRET_TOKEN : ANY_TOKEN);

/** The type of the forbidden token in `text`, for the message: never the token itself. */
function tokenIn(text: string, playground: Playground): string | undefined {
  const prefix = forbiddenToken(playground).exec(text)?.[0].slice(0, 4);
  return prefix && { pub_: 'a Public token', prv_: 'a Preview token', mgt_: 'a Management token' }[prefix];
}

async function leaks(dir: string, playground: Playground): Promise<string[]> {
  const found: string[] = [];
  const scan = async (relativeDir: string, skip: (path: string) => boolean) => {
    const absolute = join(dir, relativeDir);
    if (!existsSync(absolute)) {
      found.push(`${relativeDir} is missing after the build`);
      return;
    }
    for await (const file of files(absolute)) {
      if (skip(file)) continue;
      const token = tokenIn((await readFile(file)).toString('latin1'), playground);
      if (token) found.push(`${relative(dir, file)} contains ${token}`);
    }
  };
  for (const publicDir of playground.public) await scan(publicDir, () => false);
  for (const servedDir of playground.served ?? []) await scan(servedDir, file => SERVER_CODE.has(extname(file)));
  return found;
}

async function pageProblems(dir: string, blocks: Blocks, transferState = false, version: Version = 'published'): Promise<string[]> {
  const problems: string[] = [];
  for (const check of pageChecks(blocks, version)) {
    const file = [`${check.path}.html`, `${check.path}/index.html`].map(path => join(dir, path)).find(path => existsSync(path));
    if (!file) {
      problems.push(`${check.path}: not prerendered`);
      continue;
    }
    problems.push(...contentProblems(check, await readFile(file, 'utf8'), transferState));
  }
  const unpublished = version === 'published' ? LOCALES.map(locale => `${locale}/blog/upcoming`) : [];
  for (const slug of ['blog/upcoming', ...unpublished]) {
    if ([`${slug}.html`, `${slug}/index.html`].some(path => existsSync(join(dir, path)))) {
      problems.push(`${slug}: an unpublished document was prerendered`);
    }
  }
  const root = join(dir, 'index.html');
  const redirect = new RegExp(`<meta[^>]*http-equiv="refresh"[^>]*url=/${space.defaultLocale}"`, 'i');
  if (!existsSync(root)) {
    problems.push(`/: not prerendered`);
  } else {
    const html = await readFile(root, 'utf8');
    if (!redirect.test(html) || html.includes('data-ll-id')) {
      problems.push(`/: not a redirect to /${space.defaultLocale} (a meta refresh), though every page is under a locale`);
    }
  }
  for (const slug of ['home', helloWorldPost.fullSlug, plain.fullSlug]) {
    if ([`${slug}.html`, `${slug}/index.html`].some(path => existsSync(join(dir, path)))) {
      problems.push(`${slug}: prerendered without a locale, though every page is under one`);
    }
  }
  return problems;
}

const REDIRECTS = new Set([301, 302, 303, 307, 308]);

/** The page an outage takes down: Localess answers `503` to every read of it. */
const OUTAGE_PAGE = `de/${helloWorldPost.fullSlug}`;
const OUTAGE: Fault = { path: `contents/slugs/${helloWorldPost.fullSlug}`, locale: 'de', status: 503 };

/** How many reads of the outage page reached the mock: the client's three attempts, at least. */
function outageAttempts(): number {
  return mock.requests.filter(request => request.fault && request.path.endsWith(`/contents/slugs/${helloWorldPost.fullSlug}`)).length;
}

/** Deletes what the last build of a playground wrote. */
async function removeOutput(dir: string, playground: Playground): Promise<void> {
  for (const output of playground.clean ?? [...playground.public, ...(playground.served ?? [])]) {
    await rm(join(dir, output), { recursive: true, force: true });
  }
}

/** What is wrong with the reads of a preview deployment, or of a build in preview mode: each must ask for drafts, and get them. */
function draftReadProblems(reads: RecordedRequest[]): string[] {
  const published = new Set(reads.filter(request => request.query.version !== 'draft').map(request => request.path));
  return [...Array.from(published, path => `it read published content from ${path}`), ...requestProblems(reads)];
}

/** A static playground built in preview mode ({@link Playground.preview}): the drafts it must prerender, without a token in a file. */
async function previewBuildProblems(dir: string, playground: Playground): Promise<string[]> {
  if (!playground.pages || !playground.blocks) throw new Error(`${playground.name} has a preview build but no pages or blocks`);
  await removeOutput(dir, playground);
  mock.clearRequests();
  const problems: string[] = [];
  const { code, output } = await runScript(dir, 'build', playground.preview);
  if (code === 0) {
    if (mock.requests.length === 0) problems.push('the build read nothing from Localess');
    problems.push(...(await leaks(dir, playground)));
    problems.push(...(await pageProblems(join(dir, playground.pages), playground.blocks, playground.transferState, 'draft')));
  } else {
    problems.push(`npm run build exited with ${code}`);
    if (!values.verbose) console.error(output.split('\n').slice(-60).join('\n'));
  }
  problems.push(...draftReadProblems(mock.requests));
  return problems.map(problem => `in preview mode, ${problem}`);
}

/** A static build while Localess is down for one page: it must fail, after the client's retries. */
async function outageBuildProblems(dir: string, playground: Playground): Promise<string[]> {
  await removeOutput(dir, playground);
  mock.clearRequests();
  mock.addFaults([OUTAGE]);
  try {
    const { code } = await runScript(dir, 'build');
    const problems: string[] = [];
    if (code === 0) problems.push(`the build passed while Localess answered 503 for ${OUTAGE_PAGE}: an outage must fail the build`);
    const attempts = outageAttempts();
    if (attempts < 3)
      problems.push(`the build read ${OUTAGE_PAGE} ${attempts} time(s) during the outage, expected the client's 3 attempts`);
    return problems;
  } finally {
    mock.clearFaults();
  }
}

/**
 * A running SSR server while Localess fails, before any page is in its cache: an outage answers a `5xx` and passes once
 * Localess is back, and a single `503` is retried.
 */
async function servedFaultProblems(base: string, playground: Playground): Promise<string[]> {
  const problems: string[] = [];
  const get = async (path: string) => {
    const response = await fetch(new URL(path, base), { redirect: 'manual' });
    const html = await response.text();
    const token = tokenIn(html, playground);
    if (token) problems.push(`${path}: the answer contains ${token}`);
    return response.status;
  };
  mock.addFaults([OUTAGE]);
  try {
    const down = await get(`/${OUTAGE_PAGE}`);
    if (down < 500 || down > 599) {
      problems.push(`/${OUTAGE_PAGE}: answered ${down} while Localess answered 503, expected a 5xx`);
    }
    const attempts = outageAttempts();
    if (attempts < 3) problems.push(`/${OUTAGE_PAGE}: read ${attempts} time(s) during the outage, expected the client's 3 attempts`);
    mock.clearFaults();
    const back = await get(`/${OUTAGE_PAGE}`);
    if (back !== 200) problems.push(`/${OUTAGE_PAGE}: answered ${back} once Localess was back, expected 200, so the failure was kept`);
    mock.addFaults([{ path: 'contents/slugs/home', locale: 'fr', status: 503, times: 1 }]);
    const retried = await get('/fr/home');
    if (retried !== 200) problems.push(`/fr/home: answered ${retried} after a single 503, expected 200, since the client retries it`);
  } finally {
    mock.clearFaults();
  }
  return problems;
}

/** What is wrong with the {@link Playground.endpoints} of a server that has rendered no page yet. */
async function endpointProblems(base: string, playground: Playground): Promise<string[]> {
  const problems: string[] = [];
  for (const [path, text] of Object.entries(playground.endpoints ?? {})) {
    const response = await fetch(new URL(path, base));
    const body = await response.text();
    if (response.status !== 200) problems.push(`/${path}: answered ${response.status} before any page was rendered, expected 200`);
    else if (!body.includes(text)) problems.push(`/${path}: the answer lacks ${JSON.stringify(text)}`);
    const token = tokenIn(body, playground);
    if (token) problems.push(`/${path}: the answer contains ${token}`);
  }
  return problems;
}

/** What is wrong with the pages a running SSR server answers, and how many URLs it was asked for. */
async function servedProblems(base: string, playground: Playground, blocks: Blocks): Promise<{ problems: string[]; urls: number }> {
  const transferState = playground.transferState ?? false;
  const problems: string[] = [];
  let urls = 0;
  const get = async (path: string) => {
    urls++;
    const response = await fetch(new URL(path, base), { redirect: 'manual' });
    const html = await response.text();
    const token = tokenIn(html, playground);
    if (token) problems.push(`${path}: the answer contains ${token}`);
    return { status: response.status, location: response.headers.get('location'), html };
  };
  for (const check of pageChecks(blocks)) {
    const { status, html } = await get(`/${check.path}`);
    if (status !== 200) {
      problems.push(`/${check.path}: answered ${status}, expected 200`);
      continue;
    }
    problems.push(...contentProblems(check, html, transferState));
  }
  const root = await get('/');
  const target = root.location ? new URL(root.location, base).pathname : undefined;
  if (!REDIRECTS.has(root.status) || target !== `/${space.defaultLocale}`) {
    problems.push(`/: answered ${root.status} to ${target ?? 'nowhere'}, expected a redirect to /${space.defaultLocale}`);
  }
  for (const path of MISSING_PATHS) {
    const { status } = await get(`/${path}`);
    if (status !== 404) problems.push(`/${path}: answered ${status}, expected 404, since no page is there`);
  }
  return { problems, urls };
}

/**
 * What is wrong with a server in preview mode ({@link Playground.preview}): the drafts it must show, on every page, without a
 * token in an answer; whether each read asked for drafts; and whether a page asked for again is read again, so an editor who
 * reloads sees what was just saved.
 */
async function previewProblems(base: string, playground: Playground, blocks: Blocks): Promise<{ problems: string[]; urls: number }> {
  const problems: string[] = [];
  const firstRequest = mock.requests.length;
  let urls = 0;
  const get = async (path: string) => {
    urls++;
    const response = await fetch(new URL(`/${path}`, base), { redirect: 'manual' });
    const html = await response.text();
    const token = tokenIn(html, playground);
    if (token) problems.push(`${path}: the answer contains ${token}`);
    return { status: response.status, html };
  };
  for (const check of pageChecks(blocks, 'draft')) {
    const { status, html } = await get(check.path);
    if (status !== 200) problems.push(`${check.path}: answered ${status}, expected 200`);
    else problems.push(...contentProblems(check, html, playground.transferState ?? false));
  }
  for (const path of MISSING_DRAFT_PATHS) {
    const { status } = await get(path);
    if (status !== 404) problems.push(`${path}: answered ${status}, expected 404, since no page is there`);
  }
  const beforeReload = mock.requests.length;
  await get(`en/${helloWorldPost.fullSlug}`);
  if (!mock.requests.slice(beforeReload).some(request => request.path.endsWith(`/contents/slugs/${helloWorldPost.fullSlug}`))) {
    problems.push(`en/${helloWorldPost.fullSlug}: shown from a cache when asked for again, so a reload hides what an editor saved`);
  }
  const reads = mock.requests.slice(firstRequest);
  problems.push(...draftReadProblems(reads));
  return { problems: problems.map(problem => `in preview mode, ${problem}`), urls };
}

/** The pid of the running SSR server, whose process group is killed if this script exits while it runs. */
let serverPid: number | undefined;
process.on('exit', () => {
  if (serverPid) killGroup(serverPid, 'SIGKILL');
});
process.on('SIGINT', () => process.exit(130));
process.on('SIGTERM', () => process.exit(143));

function killGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    return;
  }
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

type Server = { url: string; output: () => string; stop: () => Promise<void> };

/** Starts a playground's built server and waits until it answers, for 30 seconds at most. */
async function startServer(
  dir: string,
  command: string[],
  env: NodeJS.ProcessEnv = {}
): Promise<Server | { problem: string; output: string }> {
  const port = await freePort();
  const [program, ...args] = command.map(part => part.replaceAll('{port}', String(port)));
  const child = spawn(resolveProgram(dir, program), args, {
    cwd: dir,
    env: { ...playgroundEnv(), ...env, PORT: String(port) },
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  serverPid = child.pid;
  let output = '';
  const collect = (chunk: Buffer) => {
    output += chunk;
    if (values.verbose) process.stdout.write(chunk);
  };
  child.stdout.on('data', collect);
  child.stderr.on('data', collect);
  const exited = new Promise<void>(resolve => child.once('close', () => resolve()));
  let running = true;
  void exited.then(() => (running = false));
  const stop = async () => {
    if (running && child.pid) {
      killGroup(child.pid, 'SIGTERM');
      const timer = setTimeout(() => child.pid && killGroup(child.pid, 'SIGKILL'), 5000);
      await exited;
      clearTimeout(timer);
    }
    serverPid = undefined;
  };
  const url = `http://localhost:${port}`;
  const deadline = Date.now() + 30_000;
  while (running && Date.now() < deadline) {
    try {
      await fetch(url, { redirect: 'manual' });
      return { url, output: () => output, stop };
    } catch {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  const problem = running ? `the server did not answer on port ${port} within 30s` : 'the server exited before it answered';
  await stop();
  return { problem, output };
}

function requestProblems(requests: RecordedRequest[]): string[] {
  return requests
    .filter(request => !request.fault && (request.status === 401 || request.status === 403 || request.status >= 500))
    .map(request => `the mock answered ${request.status} to ${request.method} ${request.path}`);
}

let mock: Awaited<ReturnType<typeof startMockServer>>;
try {
  mock = await startMockServer({ port: MOCK_PORT });
} catch (error) {
  const inUse = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
  console.error(inUse ? `Port ${MOCK_PORT} is in use: stop \`npm run e2e:mock\` first, this script starts its own.` : error);
  process.exit(2);
}

const outdated = values['no-typecheck']
  ? []
  : await staleTypes(
      selected.map(playground => playground.name),
      await generateTypes(mock)
    );

const failures: { name: string; problems: string[] }[] = [];
for (const playground of selected) {
  const dir = join(root, 'playgrounds', playground.name);
  const started = Date.now();
  const problems: string[] = [];
  mock.clearRequests();

  let typecheck = '';
  if (!values['no-typecheck'] && !playground.typesCheckedByBuild) {
    const scripts = JSON.parse(await readFile(join(dir, 'package.json'), 'utf8')).scripts ?? {};
    if (!scripts.typecheck) {
      problems.push('no typecheck script in package.json, and typesCheckedByBuild is not set in playgrounds.mts');
    } else {
      const typecheckStarted = Date.now();
      const { code, output } = await runScript(dir, 'typecheck');
      if (code !== 0) {
        problems.push(`npm run typecheck exited with ${code}`);
        if (!values.verbose) console.error(output.split('\n').slice(-60).join('\n'));
      }
      typecheck = `typecheck ${((Date.now() - typecheckStarted) / 1000).toFixed(1)}s, `;
    }
  }

  const typesChecked = problems.length === 0;

  let lint = '';
  const lintProblems: string[] = [];
  if (outdated.includes(playground.name)) {
    lintProblems.push('its localess.d.ts is not what `localess type generate` writes for the fixtures: run `npm run playgrounds:types`');
  }
  if (!values['no-lint'] && playground.lint) {
    const lintStarted = Date.now();
    for (const script of playground.lint) {
      const { code, output } = await runScript(dir, script);
      if (code !== 0) {
        lintProblems.push(`npm run ${script} exited with ${code}`);
        if (!values.verbose) console.error(output.split('\n').slice(-60).join('\n'));
      }
    }
    lint = `lint ${((Date.now() - lintStarted) / 1000).toFixed(1)}s, `;
  }

  let outage = '';
  if (typesChecked && values.faults && playground.pages && !values['no-build']) {
    const outageStarted = Date.now();
    problems.push(...(await outageBuildProblems(dir, playground)));
    outage = `; outage build failed as expected in ${((Date.now() - outageStarted) / 1000).toFixed(1)}s`;
    mock.clearRequests();
  }

  let previewed = '';
  if (typesChecked && playground.preview && playground.pages && !values['no-build']) {
    const previewStarted = Date.now();
    problems.push(...(await previewBuildProblems(dir, playground)));
    previewed = `; drafts in a build of ${((Date.now() - previewStarted) / 1000).toFixed(1)}s`;
    mock.clearRequests();
  }

  if (typesChecked && !values['no-build']) {
    await removeOutput(dir, playground);
    const { code, output } = await runScript(dir, 'build');
    if (code !== 0) {
      problems.push(`npm run build exited with ${code}`);
      if (!values.verbose) console.error(output.split('\n').slice(-60).join('\n'));
    }
    for (const text of playground.output ?? []) {
      if (!output.includes(text)) problems.push(`the build's output lacks ${JSON.stringify(text)}`);
    }
    problems.push(...requestProblems(mock.requests));
  }
  const buildRequests = mock.requests.length;
  if (problems.length === 0) {
    problems.push(...(await leaks(dir, playground)));
    if (playground.pages) {
      if (!playground.blocks) throw new Error(`${playground.name} has pages but no blocks`);
      problems.push(...(await pageProblems(join(dir, playground.pages), playground.blocks, playground.transferState)));
    }
    if (playground.spa) {
      if (!playground.blocks) throw new Error(`${playground.name} has spa but no blocks`);
      problems.push(...(await spaProblems(dir, playground.spa, buildRequests, mock.space.publicToken)));
    }
  }
  let served = '';
  if (problems.length === 0 && playground.serve && !values['no-serve']) {
    if (!playground.blocks) throw new Error(`${playground.name} has serve but no blocks`);
    const serveStarted = Date.now();
    const server = await startServer(dir, playground.serve);
    if ('problem' in server) {
      problems.push(server.problem);
      if (!values.verbose) console.error(server.output.split('\n').slice(-60).join('\n'));
    } else {
      try {
        problems.push(...(await endpointProblems(server.url, playground)));
        problems.push(...(await servedFaultProblems(server.url, playground)));
        const result = await servedProblems(server.url, playground, playground.blocks);
        problems.push(...result.problems, ...requestProblems(mock.requests.slice(buildRequests)));
        const seconds = ((Date.now() - serveStarted) / 1000).toFixed(1);
        served = `; served ${result.urls} URLs in ${seconds}s, ${mock.requests.length - buildRequests} API requests`;
      } finally {
        await server.stop();
      }
      if (problems.length > 0 && !values.verbose) console.error(server.output().split('\n').slice(-30).join('\n'));
    }
  }

  if (problems.length === 0 && playground.serve && playground.preview && !values['no-serve']) {
    if (!playground.blocks) throw new Error(`${playground.name} has preview but no blocks`);
    const previewStarted = Date.now();
    const server = await startServer(dir, playground.serve, playground.preview);
    if ('problem' in server) {
      problems.push(`in preview mode, ${server.problem}`);
      if (!values.verbose) console.error(server.output.split('\n').slice(-60).join('\n'));
    } else {
      try {
        const result = await previewProblems(server.url, playground, playground.blocks);
        problems.push(...result.problems);
        previewed = `; drafts on ${result.urls} URLs in ${((Date.now() - previewStarted) / 1000).toFixed(1)}s`;
      } finally {
        await server.stop();
      }
      if (problems.length > 0 && !values.verbose) console.error(server.output().split('\n').slice(-30).join('\n'));
    }
  }

  problems.push(...lintProblems);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const requests = values['no-build'] || !typesChecked ? '' : `, ${buildRequests} API requests`;
  console.log(
    `${problems.length === 0 ? 'ok  ' : 'FAIL'} ${playground.name} (${typecheck}${lint}${seconds}s${requests}${served}${previewed}${problems.length === 0 ? outage : ''})`
  );
  for (const problem of problems) console.log(`       ${problem}`);
  if (problems.length > 0) failures.push({ name: playground.name, problems });
}

await mock.close();

if (failures.length > 0) {
  console.error(`\n${failures.length} of ${selected.length} playground(s) failed: ${failures.map(failure => failure.name).join(', ')}`);
  process.exit(1);
}
const servedCount = values['no-serve'] ? 0 : selected.filter(playground => playground.serve).length;
const servedText = servedCount > 0 ? `, ${servedCount} of them served and requested` : '';
const checked = [values['no-typecheck'] ? '' : 'type-checked', values['no-lint'] ? '' : 'linted'].filter(Boolean).join(', ');
const previewCount = selected.filter(it => it.preview && !(it.serve ? values['no-serve'] : values['no-build'])).length;
const previewText = previewCount > 0 ? `, ${previewCount} showed drafts in preview mode` : '';
const typesText = checked ? ` ${checked} and` : '';
console.log(
  `\nAll ${selected.length} playground(s)${typesText} built against the mock${servedText}${previewText}, with no token in what a browser loads that should not be there.`
);
