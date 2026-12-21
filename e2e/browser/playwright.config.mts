import { join } from 'node:path';

import { defineConfig } from '@playwright/test';

import { type Playground, playgroundEnv, PLAYGROUNDS, resolveProgram, ROOT } from '../playgrounds.mts';

/** Each playground is served on its own port, from this one up, in the order of {@link PLAYGROUNDS}. */
const FIRST_PORT = 4600;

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
  projects: PLAYGROUNDS.map((playground, index) => {
    const { name } = playground;
    const port = FIRST_PORT + index;
    return {
      name,
      use: { browserName: 'chromium', baseURL: `http://localhost:${port}` },
      webServer: {
        command: serveCommand(playground, port),
        cwd: join(ROOT, 'playgrounds', name),
        url: `http://localhost:${port}/en/home`,
        env: { ...env, PORT: String(port) },
        reuseExistingServer: false,
        timeout: 60_000,
        name,
      },
    };
  }),
});
