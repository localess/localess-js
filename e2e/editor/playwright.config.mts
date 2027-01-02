import { join } from 'node:path';

import { defineConfig } from '@playwright/test';

import { ORIGIN, RUN_COMMAND } from '../localess.mts';
import { PLAYGROUNDS, ROOT } from '../playgrounds.mts';

export default defineConfig({
  testDir: '.',
  outputDir: join(ROOT, 'e2e', 'editor', '.results'),
  globalSetup: './global-setup.mts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  expect: { timeout: 10_000 },
  use: {
    browserName: 'chromium',
    baseURL: ORIGIN,
    viewport: { width: 1700, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: RUN_COMMAND,
    url: `${ORIGIN}/api/health`,
    reuseExistingServer: false,
    timeout: 300_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 15_000 },
    name: 'localess',
  },
  projects: PLAYGROUNDS.filter(playground => playground.spa || playground.serve).map(({ name }) => ({ name })),
});
