import { join } from 'node:path';

import { defineConfig, type Project } from '@playwright/test';

import { type Playground, playgroundEnv, PLAYGROUNDS, resolveProgram, ROOT } from '../playgrounds.mts';
import { PREVIEW_PROJECT_SUFFIX } from './helpers.mts';

/** Each playground is served on its own port, from this one up, in the order of {@link PLAYGROUNDS}, then their preview deployments. */
const FIRST_PORT = 4600;

/** The tests of the preview deployments, which show drafts. The other tests expect published content. */
const PREVIEW_TESTS = 'preview.spec.mts';

const MOCK_ORIGIN = 'http://127.0.0.1:4400';

function quote(part: string): string {
  return /^[\w./:=@-]+$/.test(part) ? part : `'${part.replaceAll("'", `'\\''`)}'`;
}

/** The command that serves a built playground: its own server for an SSR one, `e2e/static-server.mts` for a static one or an SPA. */
function serveCommand(playground: Playground, port: number): string {
  const dir = join(ROOT, 'playgrounds', playground.name);
  if (playground.serve) {
    const [program, ...args] = playground.serve.map(part => part.replaceAll('{port}', String(port)));
    return [resolveProgram(dir, program), ...args].map(quote).join(' ');
  }
  const server = join(ROOT, 'e2e', 'static-server.mts');
  if (playground.spa) {
    return [process.execPath, server, join(dir, playground.spa.dir), String(port), playground.spa.fallback].map(quote).join(' ');
  }
  if (!playground.pages) throw new Error(`${playground.name} has neither serve, pages nor spa`);
  return [process.execPath, server, join(dir, playground.pages), String(port)].map(quote).join(' ');
}

const env = Object.fromEntries(Object.entries(playgroundEnv()).filter((entry): entry is [string, string] => entry[1] !== undefined));

/** The project of a playground, or with `preview`, those variables, the one of its preview deployment. */
function project(playground: Playground, port: number, preview?: Record<string, string>): Project {
  const name = preview ? playground.name + PREVIEW_PROJECT_SUFFIX : playground.name;
  return {
    name,
    ...(preview ? { testMatch: PREVIEW_TESTS } : { testIgnore: PREVIEW_TESTS }),
    use: { browserName: 'chromium', baseURL: `http://localhost:${port}` },
    webServer: {
      command: serveCommand(playground, port),
      cwd: join(ROOT, 'playgrounds', playground.name),
      url: `http://localhost:${port}/en/home`,
      env: { ...env, ...preview, PORT: String(port) },
      reuseExistingServer: false,
      timeout: 60_000,
      name,
    },
  };
}

export default defineConfig({
  testDir: '.',
  outputDir: join(ROOT, 'e2e', 'browser', '.results'),
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: `${quote(process.execPath)} e2e/mock-server/start.mts`,
    cwd: ROOT,
    url: `${MOCK_ORIGIN}/__e2e/requests`,
    reuseExistingServer: !process.env.CI,
    name: 'mock',
  },
  projects: [
    ...PLAYGROUNDS.map((playground, index) => project(playground, FIRST_PORT + index)),
    ...PLAYGROUNDS.flatMap((playground, index) =>
      playground.preview && playground.serve ? [project(playground, FIRST_PORT + PLAYGROUNDS.length + index, playground.preview)] : []
    ),
  ],
});
