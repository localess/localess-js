import { svelteTesting } from '@testing-library/svelte/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

const SERVER_TESTS = 'src/**/*-ssr.test.ts';

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [sveltekit(), svelteTesting()],
        test: {
          name: 'browser',
          environment: 'jsdom',
          setupFiles: ['./vitest-setup.ts'],
          include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
          exclude: [SERVER_TESTS],
        },
      },
      // Without svelteTesting(), which resolves `svelte` to its browser build: in an app the server build renders.
      {
        plugins: [sveltekit()],
        test: { name: 'server', environment: 'node', include: [SERVER_TESTS] },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      exclude: ['**/*.test.ts', '**/*.d.ts', 'dist/**', 'vite.config.ts', 'vite.plugin.config.mts', 'vitest.config.ts', 'src/routes/**'],
      thresholds: {
        statements: 70,
        branches: 65,
        functions: 70,
        lines: 70,
      },
    },
  },
});
