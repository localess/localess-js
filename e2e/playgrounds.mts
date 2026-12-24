import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { space } from './mock-server/fixtures/space.mts';

/** The repository's root. */
export const ROOT = join(import.meta.dirname, '..');

/** A playground to build, and where its build puts what a browser can load. */
export type Playground = {
  name: string;
  /** Directories, relative to the playground, whose every file a browser can load. */
  public: string[];
  /**
   * Directories holding server files that a browser can still load through the server (Next.js's prerendered HTML and
   * RSC payloads): only files whose extension is not in {@link SERVER_CODE} are checked.
   */
  served?: string[];
  /** Where the prerendered pages are, for a playground that prerenders the fixtures. */
  pages?: string;
  /**
   * A browser-only app: its build reads nothing from Localess, and every path the build has no file for is answered with
   * `fallback`, as an SPA host does, so the app's router renders it in the browser with a Public token.
   */
  spa?: { dir: string; fallback: string };
  /** What to delete before the build. Defaults to {@link Playground.public} and {@link Playground.served}. */
  clean?: string[];
  /**
   * How to start the built server, for an SSR playground: the command, run in the playground, with `{port}` replaced by a
   * free port, which is also in `PORT`. `node` runs this Node.js; any other program is a binary of the playground's
   * `node_modules/.bin`, or the root's, as `npm run` finds it.
   */
  serve?: string[];
  /**
   * It has a preview mode, which shows drafts with these variables, as the deployment editors use would. With
   * {@link Playground.serve}, the server of the same build is started with them: the harness starts it a second time to check
   * that, and the browser tests click through it. With {@link Playground.pages}, the site is built with them: the harness builds
   * it that way first, so the published build is what stays on disk.
   */
  preview?: Record<string, string>;
  /**
   * API routes the served app has, each with a text its answer must hold. They are the server's first requests, before any
   * page: code only a page sets up is not there yet.
   */
  endpoints?: Record<string, string>;
  /** How the `components` page renders its blocks. Required with {@link Playground.pages}, {@link Playground.serve} and {@link Playground.spa}. */
  blocks?: Blocks;
  /** It registers its components with `import()`, `Page` aside, so the browser loads a component's file when a page first shows it. */
  lazyComponents?: true;
  /** Its router throws a loader's error inside React (TanStack Router), and React logs every error a component catches. */
  logsCaughtErrors?: true;
  /** Text the build's output must contain, such as a warning. */
  output?: string[];
  /** Each prerendered page hands its locale's translations to the browser in Angular's `TransferState` (`<script id="ng-state">`). */
  transferState?: boolean;
  /**
   * What its pages do when the Visual Editor shows them in an iframe. `true` (the default): they load the sync script and apply
   * the live edits. `'reload'`: they load it, so the editor can select blocks, but apply no edit, and reload on `save`, `publish`
   * and `unpublish` (Astro's `enableSync` under static output, whose pages render at build time only). `false`: they never load it.
   */
  liveEditing?: boolean | 'reload';
  /**
   * What a page with live editing does on the editor's `save`, `publish` and `unpublish`: `keep` (the default) goes on
   * showing what was edited; `render` renders the page again from Localess, in place; `reload` reloads it.
   */
  saveEvents?: 'keep' | 'render' | 'reload';
  /**
   * Its build type-checks every file, templates included (`next build`, `ng build`), so it has no
   * `typecheck` script. Every other playground has one, run with its framework's own checker before the build.
   */
  typesCheckedByBuild?: true;
  /** The npm scripts that lint it, run before the build, as in its framework's template: ESLint, and Prettier's `--check`. */
  lint?: string[];
};

/** How a playground renders the blocks of the `components` fixture. */
export type Blocks = {
  /** `folder`: its `componentsDir` holds a `TeaserCard` component. `hand`: it registers `Page` and `Button` only. */
  registry: 'folder' | 'hand';
  /**
   * What it shows for a block with no component. `component`: its fallback component, `[data-e2e="fallback"]` with the
   * block's `data-ll-*` attributes and schema name. `hidden`: nothing, its fallback is `false`. Not set: the "No component
   * for schema" message, with the same attributes, so an editor can click it.
   */
  fallback?: 'component' | 'hidden';
  /**
   * It has the Nuxt cases: `ClientNote.client.vue`, `Chart.server.vue` and `RichText.vue`. `browser`: the browser renders its
   * pages, so they show `ClientNote`, where a page rendered on a server or in the build holds an empty placeholder.
   */
  nuxt?: true | 'browser';
};

/** The line of the configuration message a build prints about its components, read from `dir` and 10 set by hand. */
const configMessage = (dir: string) => `from ${dir}, 10 set by hand`;

const SERVER_COMPONENT_WARNING = '[@localess/nuxt] Server components are not registered';

/**
 * Vite refuses a second `vite preview` of a project, as a likely mistake. The browser tests run two on purpose, the public and the
 * preview deployment of one build, which both only read.
 */
const VITE_PREVIEW = ['vite', 'preview', '--port', '{port}', '--strictPort', '--bypass-lock'];

/** The {@link Playground.preview} of a playground that reads the variable itself. */
const PREVIEW_ENV = { LOCALESS_PREVIEW: 'true' };

export const PLAYGROUNDS: Playground[] = [
  {
    name: 'next-ssr',
    public: ['.next/static'],
    served: ['.next/server/app'],
    clean: ['.next'],
    serve: ['next', 'start', '-p', '{port}'],
    preview: PREVIEW_ENV,
    blocks: { registry: 'hand' },
    saveEvents: 'render',
    typesCheckedByBuild: true,
    lint: ['lint'],
  },
  {
    name: 'next-ssg',
    public: ['out'],
    pages: 'out',
    preview: PREVIEW_ENV,
    clean: ['.next', 'out'],
    blocks: { registry: 'hand' },
    typesCheckedByBuild: true,
    lint: ['lint'],
  },
  {
    name: 'react-router-ssr',
    public: ['build/client'],
    serve: ['react-router-serve', './build/server/index.js'],
    preview: PREVIEW_ENV,
    output: [configMessage('app/components/localess')],
    blocks: { registry: 'folder', fallback: 'component' },
  },
  {
    name: 'react-router-ssg',
    public: ['build/client'],
    pages: 'build/client',
    preview: PREVIEW_ENV,
    output: [configMessage('app/components/localess')],
    blocks: { registry: 'folder' },
  },
  {
    name: 'tanstack-start-ssr',
    public: ['dist/client'],
    serve: VITE_PREVIEW,
    preview: PREVIEW_ENV,
    output: [configMessage('src/components/localess')],
    blocks: { registry: 'folder' },
    lint: ['lint', 'check'],
  },
  {
    name: 'tanstack-start-ssg',
    public: ['dist/client'],
    pages: 'dist/client',
    preview: PREVIEW_ENV,
    output: [configMessage('src/components/localess')],
    blocks: { registry: 'folder', fallback: 'hidden' },
    lint: ['lint', 'check'],
  },
  {
    name: 'nuxt-ssr',
    public: ['.output/public'],
    output: [SERVER_COMPONENT_WARNING, configMessage('~/components/localess')],
    serve: ['node', '.output/server/index.mjs'],
    preview: { NUXT_LOCALESS_VERSION: 'draft', NUXT_LOCALESS_CACHE_TTL: 'false' },
    blocks: { registry: 'folder', nuxt: true, fallback: 'component' },
  },
  {
    name: 'nuxt-ssg',
    public: ['.output/public'],
    pages: '.output/public',
    preview: PREVIEW_ENV,
    clean: ['.output'],
    blocks: { registry: 'folder', nuxt: true },
    output: [SERVER_COMPONENT_WARNING, configMessage('~/components/localess')],
  },
  {
    name: 'svelte-kit-ssr',
    public: ['.svelte-kit/output/client'],
    serve: VITE_PREVIEW,
    preview: PREVIEW_ENV,
    blocks: { registry: 'hand' },
  },
  {
    name: 'svelte-kit-ssg',
    public: ['build'],
    pages: 'build',
    preview: PREVIEW_ENV,
    clean: ['build', '.svelte-kit'],
    output: [configMessage('src/lib/components/localess')],
    blocks: { registry: 'folder' },
  },
  {
    name: 'astro-ssr',
    public: ['dist/client'],
    serve: ['node', 'dist/server/entry.mjs'],
    preview: PREVIEW_ENV,
    endpoints: { 'api/home.json': `/api/cdn/v1/spaces/${space.id}/assets/images%2Flogo.png?w=800` },
    output: [configMessage('src/components/localess')],
    blocks: { registry: 'folder', fallback: 'component' },
    saveEvents: 'reload',
  },
  {
    name: 'astro-ssg',
    public: ['dist'],
    pages: 'dist',
    preview: PREVIEW_ENV,
    output: [configMessage('src/components/localess')],
    blocks: { registry: 'folder' },
    liveEditing: 'reload',
    saveEvents: 'reload',
  },
  {
    name: 'angular-ssr',
    public: ['dist/angular-ssr/browser'],
    serve: ['node', 'dist/angular-ssr/server/server.mjs'],
    preview: PREVIEW_ENV,
    blocks: { registry: 'hand' },
    lazyComponents: true,
    transferState: true,
    typesCheckedByBuild: true,
  },
  {
    name: 'angular-ssg',
    public: ['dist/angular-ssg/browser'],
    pages: 'dist/angular-ssg/browser',
    preview: PREVIEW_ENV,
    blocks: { registry: 'hand', fallback: 'hidden' },
    lazyComponents: true,
    transferState: true,
    typesCheckedByBuild: true,
  },
  {
    name: 'analog-ssr',
    public: ['dist/client', 'dist/analog/public'],
    serve: ['node', 'dist/analog/server/index.mjs'],
    preview: PREVIEW_ENV,
    blocks: { registry: 'hand' },
    lazyComponents: true,
    transferState: true,
  },
  {
    name: 'analog-ssg',
    public: ['dist/client', 'dist/analog/public'],
    pages: 'dist/analog/public',
    preview: PREVIEW_ENV,
    blocks: { registry: 'hand' },
    lazyComponents: true,
    transferState: true,
  },
  {
    name: 'vue-spa',
    public: ['dist'],
    spa: { dir: 'dist', fallback: 'index.html' },
    blocks: { registry: 'folder' },
    output: [configMessage('src/components/localess')],
    lint: ['lint'],
  },
  {
    name: 'nuxt-spa',
    public: ['.output/public'],
    spa: { dir: '.output/public', fallback: '200.html' },
    clean: ['.output'],
    blocks: { registry: 'folder', nuxt: 'browser' },
    output: [SERVER_COMPONENT_WARNING, configMessage('~/components/localess')],
  },
  {
    name: 'svelte-kit-spa',
    public: ['build'],
    spa: { dir: 'build', fallback: '200.html' },
    clean: ['build', '.svelte-kit'],
    output: [configMessage('src/lib/components/localess')],
    blocks: { registry: 'folder' },
  },
  {
    name: 'svelte-spa',
    public: ['dist'],
    spa: { dir: 'dist', fallback: 'index.html' },
    output: [configMessage('src/components/localess')],
    blocks: { registry: 'folder' },
  },
  {
    name: 'react-spa',
    public: ['dist'],
    spa: { dir: 'dist', fallback: 'index.html' },
    blocks: { registry: 'hand' },
    lint: ['lint'],
  },
  {
    name: 'next-spa',
    public: ['out'],
    spa: { dir: 'out', fallback: 'index.html' },
    clean: ['.next', 'out'],
    blocks: { registry: 'hand' },
    typesCheckedByBuild: true,
    lint: ['lint'],
  },
  {
    name: 'react-router-spa',
    public: ['build/client'],
    spa: { dir: 'build/client', fallback: 'index.html' },
    clean: ['build'],
    output: [configMessage('app/components/localess')],
    blocks: { registry: 'folder' },
  },
  {
    name: 'tanstack-start-spa',
    public: ['dist/client'],
    spa: { dir: 'dist/client', fallback: '_shell.html' },
    logsCaughtErrors: true,
    clean: ['dist'],
    output: [configMessage('src/components/localess')],
    blocks: { registry: 'folder' },
    lint: ['lint', 'check'],
  },
  {
    name: 'angular-spa',
    public: ['dist/angular-spa/browser'],
    spa: { dir: 'dist/angular-spa/browser', fallback: 'index.html' },
    blocks: { registry: 'hand' },
    lazyComponents: true,
    typesCheckedByBuild: true,
  },
  {
    name: 'analog-spa',
    public: ['dist'],
    spa: { dir: 'dist', fallback: 'index.html' },
    blocks: { registry: 'hand' },
    lazyComponents: true,
  },
];

/**
 * The environment a playground builds and runs in: this one, without any `LOCALESS_*` variable, or Nuxt's name for one, so no real
 * credential reaches it.
 */
export function playgroundEnv(): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(NUXT_(PUBLIC_)?)?LOCALESS_/.test(key)));
}

/** A {@link Playground.serve} program: this Node.js for `node`, else a binary of the playground's `node_modules/.bin` or the root's. */
export function resolveProgram(dir: string, program: string): string {
  if (program === 'node') return process.execPath;
  const bins = [join(dir, 'node_modules', '.bin', program), join(ROOT, 'node_modules', '.bin', program)];
  return bins.find(bin => existsSync(bin)) ?? program;
}
