<br/>
<br/>
<img src="https://raw.githubusercontent.com/localess/localess/main/docs/img/logo-adaptive.svg" alt="Localess logo">
<br/>
<br/>

---

# localess-js

Official JavaScript/TypeScript SDK monorepo for the [Localess](https://localess.app) headless CMS platform.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js >= 24](https://img.shields.io/badge/node-%3E%3D24-brightgreen)](https://nodejs.org)

---

## Overview

Localess is a headless CMS designed for teams that need flexible content management with multi-locale support, a Visual Editor, and a
developer-friendly API. This repository houses all official JavaScript and TypeScript integrations as a single npm workspaces monorepo.

Guides for every framework, the CLI, and the REST API are on [localess.app](https://localess.app/docs). To run Localess yourself, see
[Setup](https://localess.app/docs/setup) and the [platform repository](https://github.com/localess/localess).

Keeping all packages together in one repository ensures that shared types and interfaces remain consistent, changes to the core SDK are
immediately reflected in framework-specific packages, and versioning stays synchronized across the entire SDK surface. All packages share
one version number (lockstep semver).

---

## Packages

| Package                                           | Description                                                                                                                                                                                         |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@localess/model`](packages/model)               | Shared domain-model types (content, assets, links, references, rich text, locales, spaces, translations, schemas), and the `findLink`, `findReference` and `findAsset` helpers. Zero dependencies.  |
| [`@localess/client`](packages/client)             | Core JavaScript/TypeScript SDK. Fetch content, translations, and assets from the Localess API. For servers and builds, and for browser-only apps with a Public token.                               |
| [`@localess/richtext`](packages/richtext)         | Framework-neutral rich text model and HTML renderer for Localess's TipTap JSON content, and HTML and Markdown parsers that turn existing content into it. No dependencies beyond `@localess/model`. |
| [`@localess/live-preview`](packages/live-preview) | Framework-neutral Visual Editor bridge: sync script loading, `data-ll-*` editable attributes, editor events, sync controller. Used by every framework package.                                      |
| [`@localess/schema`](packages/schema)             | Programmatic schema definitions (`defineSchema`, `defineEnum`, `defineField`, `defineConfig`) with TypeScript content type inference, and validation. No dependencies beyond `@localess/model`.     |
| [`@localess/react`](packages/react)               | React integration (incl. Next.js, React Router, TanStack Start). Dynamic component mapping, rich text, Visual Editor sync.                                                                          |
| [`@localess/angular`](packages/angular)           | Angular integration. Components, directives, pipes, services, rich text, and Visual Editor sync.                                                                                                    |
| [`@localess/vue`](packages/vue)                   | Vue 3 integration. Components, composables, Vite plugin, rich text, and Visual Editor sync. For Nuxt, use `@localess/nuxt`.                                                                         |
| [`@localess/nuxt`](packages/nuxt)                 | Nuxt module wrapping `@localess/vue`. Config-driven setup, a token that stays on the server, component auto-registration, server client.                                                            |
| [`@localess/svelte`](packages/svelte)             | Svelte 5 integration (incl. SvelteKit). Components, stores, Vite plugin, rich text, and Visual Editor sync.                                                                                         |
| [`@localess/astro`](packages/astro)               | Astro integration. Config-driven setup, native `.astro` components, rich text, and Visual Editor sync with live preview.                                                                            |
| [`@localess/cli`](packages/cli)                   | Command-line interface. Manage translations, generate TypeScript types, pull/push/diff/validate schemas, and write the packages' agent docs into your project (`agents-md`).                        |

### Package Dependency Graph

```
                       ┌──▶ @localess/model
@localess/react   ─────┼──▶ @localess/client ──▶ @localess/model, @localess/live-preview
@localess/angular ─────┤
@localess/vue     ─────┼──▶ @localess/richtext ──▶ @localess/model
@localess/svelte  ─────┤
@localess/astro   ─────┴──▶ @localess/live-preview ──▶ @localess/model

@localess/nuxt    ────────▶ @localess/vue

                       ┌──▶ @localess/model
@localess/cli     ─────┼──▶ @localess/client ──▶ @localess/model, @localess/live-preview
                       └──▶ @localess/schema ──▶ @localess/model
```

`@localess/model` is the root of the graph and depends on nothing. `@localess/richtext`, `@localess/schema`, and `@localess/live-preview`
depend only on `@localess/model`; `@localess/client` depends on `@localess/model` and `@localess/live-preview`. The framework packages
depend on `@localess/client`, `@localess/model`, `@localess/richtext`, and `@localess/live-preview`; `@localess/cli` depends on
`@localess/client`, `@localess/model`, and `@localess/schema`. Dependent packages never depend on each other, with one sanctioned exception:
`@localess/nuxt` wraps `@localess/vue`. See [`docs/decisions/`](docs/decisions/) for the reasoning behind these boundaries.

---

## Quick Start

Choose the package that fits your use case:

### Server-side / Framework-agnostic

```bash
npm install @localess/client
```

```ts
import { localessClient } from '@localess/client';

const client = localessClient({
  origin: 'https://cms.example.com',
  spaceId: 'YOUR_SPACE_ID',
  token: process.env.LOCALESS_API_TOKEN!, // On the server: a Public token (published content) or a Preview token (drafts too)
});

const content = await client.getContentBySlug('home');
const translations = await client.getTranslations('en');
```

→ See the full [`@localess/client` documentation](packages/client/README.md)

---

### React (including Next.js, React Router, TanStack Start)

```bash
npm install @localess/react
```

```tsx
// lib/localess.ts: imported by the root layout, runs on the server
import { defineLocaless, localessClient } from '@localess/react';
import { Footer, HeroSection, Page } from '@/components/localess';

const space = { origin: process.env.LOCALESS_ORIGIN!, spaceId: process.env.LOCALESS_SPACE_ID! };

// Fetches the content; the token stays on the server
export const client = localessClient({ ...space, token: process.env.LOCALESS_API_TOKEN! });

// Sets up rendering; it takes no token
defineLocaless({
  ...space,
  enableSync: process.env.LOCALESS_PREVIEW === 'true', // only on the deployment editors use
  components: { Page, HeroSection, Footer }, // keys are schema ids
});
```

→ See the full [`@localess/react` documentation](packages/react/README.md)

---

### Angular

```bash
npm install @localess/angular
```

```ts
// app.config.ts: renders, no token
import type { ApplicationConfig } from '@angular/core';
import { provideLocaless } from '@localess/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    provideLocaless({
      origin: 'https://cms.example.com',
      spaceId: 'YOUR_SPACE_ID',
      enableSync: true,
    }),
  ],
};

// app.config.server.ts: fetches, so the token never reaches the browser
import type { ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { provideLocalessClient } from '@localess/angular';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes)), provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! })],
};
```

→ See the full [`@localess/angular` documentation](packages/angular/README.md)

---

### Vue (including Nuxt)

```bash
npm install @localess/vue
```

```ts
// src/main.ts: renders, no token
import { defineLocaless } from '@localess/vue';
import { createApp } from 'vue';
import App from './App.vue';
import ButtonComponent from './components/Button.vue';
import PageComponent from './components/Page.vue';

defineLocaless({
  origin: 'https://cms.example.com',
  spaceId: 'your-space-id',
  components: { page: PageComponent, button: ButtonComponent },
  enableSync: true,
});

createApp(App).mount('#app');
```

```ts
// src/localess.ts: fetches, in the browser with a Public token
import { localessClient } from '@localess/vue';

export const client = localessClient({
  origin: 'https://cms.example.com',
  spaceId: 'your-space-id',
  token: 'YOUR_PUBLIC_TOKEN',
});
```

In a Nuxt app, use [`@localess/nuxt`](packages/nuxt/README.md) instead: it keeps the token on the server.

→ See the full [`@localess/vue` documentation](packages/vue/README.md)

---

### Svelte (including SvelteKit)

```bash
npm install @localess/svelte
```

```svelte
<!-- src/routes/+layout.svelte: renders, no token -->
<script lang="ts">
  import { defineLocaless } from "@localess/svelte";
  import Button from "$lib/components/Button.svelte";
  import Page from "$lib/components/Page.svelte";

  defineLocaless({
    origin: "https://cms.example.com",
    spaceId: "your-space-id",
    components: { page: Page, button: Button },
    enableSync: true,
  });
</script>
```

```ts
// src/lib/server/localess.ts: fetches, on the server
import { localessClient } from '@localess/svelte';
import { LOCALESS_API_TOKEN } from '$app/env/private';

export const client = localessClient({
  origin: 'https://cms.example.com',
  spaceId: 'your-space-id',
  token: LOCALESS_API_TOKEN,
});
```

→ See the full [`@localess/svelte` documentation](docs/svelte.md)

---

### Astro

```bash
npm install @localess/astro
```

```js
// astro.config.mjs: which component renders which schema. No token.
import { defineConfig, envField } from 'astro/config';
import { localess } from '@localess/astro';

export default defineConfig({
  env: {
    schema: { LOCALESS_API_TOKEN: envField.string({ context: 'server', access: 'secret' }) },
  },
  integrations: [
    localess({
      origin: 'https://cms.example.com',
      spaceId: 'YOUR_SPACE_ID',
      componentsDir: 'src/components/localess',
    }),
  ],
});
```

```ts
// src/lib/localess.ts: fetches, on the server
import { localessClient } from '@localess/astro';
import { LOCALESS_API_TOKEN } from 'astro:env/server';

export const client = localessClient({
  origin: 'https://cms.example.com',
  spaceId: 'YOUR_SPACE_ID',
  token: LOCALESS_API_TOKEN,
});
```

→ See the full [`@localess/astro` documentation](packages/astro/docs)

---

### Schema as code

```bash
npm install @localess/schema
```

```ts
import { defineConfig, defineEnum, defineSchema, type InferContentData } from '@localess/schema';

const Size = defineEnum({
  id: 'Size',
  displayName: 'Size',
  values: [
    { name: 'Small', value: 'small' },
    { name: 'Large', value: 'large' },
  ],
});

const Page = defineSchema({
  id: 'Page',
  type: 'root',
  displayName: 'Page',
  fields: [
    { name: 'title', kind: 'text', required: true },
    { name: 'size', kind: 'option', source: Size }, // by-value ref, normalized to 'Size'
  ],
});

export const config = defineConfig({ schemas: [Size, Page] });
export type Content = InferContentData<typeof config>;
```

→ See the full [`@localess/schema` documentation](packages/schema/docs/defining.md)

---

### CLI (Translations, Type Generation & Schemas)

```bash
npm install @localess/cli -D

npx @localess/cli login
npx @localess/cli translation pull en --path ./locales/en.json
npx @localess/cli type generate
npx @localess/cli schema validate ./schemas/index.ts
```

→ See the full [`@localess/cli` documentation](packages/cli/README.md)

---

## Repository Structure

```
localess-js/
├── packages/
│   ├── model/           # @localess/model
│   ├── client/          # @localess/client
│   ├── richtext/        # @localess/richtext
│   ├── live-preview/    # @localess/live-preview
│   ├── schema/          # @localess/schema
│   ├── react/           # @localess/react
│   ├── angular/         # @localess/angular
│   ├── vue/             # @localess/vue
│   ├── nuxt/            # @localess/nuxt
│   ├── svelte/          # @localess/svelte
│   ├── astro/           # @localess/astro
│   └── cli/             # @localess/cli
├── playgrounds/         # Example apps per framework, <framework>-ssr and <framework>-ssg
│                        # (next, react-router, tanstack-start, nuxt, svelte-kit, astro,
│                        # angular, analog), and browser-only <framework>-spa (the same
│                        # without astro, and react, vue and svelte with Vite alone);
│                        # and schema
├── e2e/                 # The built packages against a mock Localess API (no real space or token)
├── docs/                # Project reference and architectural decision records (ADRs)
├── package.json         # Workspace root (npm workspaces)
└── LICENSE
```

---

## Development

### Requirements

- Node.js >= 24.15.0 (`@localess/cli` and `@localess/angular` need it; the other packages run on 24.0.0)
- npm >= 10 (for workspaces support)

### Install Dependencies

```bash
npm install
```

### Build All Packages

```bash
# Build all packages in dependency order
# (model, live-preview, richtext, client, schema, react, vue, svelte, cli, angular, astro, nuxt)
npm run build

# Build individual packages
npm run build:model
npm run build:live-preview
npm run build:richtext
npm run build:client
npm run build:schema
npm run build:react
npm run build:vue
npm run build:svelte
npm run build:cli
npm run build:angular
npm run build:astro
npm run build:nuxt
```

`@localess/model` must be built before running the client, richtext, or schema tests; `@localess/live-preview` before building
`@localess/client`; `@localess/richtext` before the framework package tests; `@localess/schema` before the CLI tests; `@localess/vue` before
building `@localess/nuxt`.

### Run Tests

All packages have test suites (vitest everywhere, including `@localess/angular` via Angular CLI's unit-test builder):

```bash
npm test

# Run a single package's tests
npm test --workspace=@localess/angular
npm run test:cli

# Run a single test file
npx vitest run packages/cli/src/commands/login/login.test.ts
```

### End-to-end tests

The built packages against a local mock of the Localess API, with made-up space and tokens, so they need no network and no secrets. See
[`e2e/README.md`](e2e/README.md).

```bash
npm run build
npm run test:e2e
npm run test:docs      # type-checks every code example of the docs, READMEs and upgrade guide (about 5 seconds)
npm run test:playgrounds   # type-checks, lints and builds every playground against the mock and checks what it outputs
npm run test:browser       # opens the built playgrounds in Chromium (after test:playgrounds; npx playwright install chromium once)
npm run test:platform      # changes schemas from code on a real Localess with content: nothing may be lost (needs Docker)
npm run test:editor        # the Visual Editor of a real Localess (needs Docker, after test:playgrounds)
npm run playgrounds:types  # writes every playground's localess.d.ts from the mock's schemas; run it after changing them
npm run test:installed     # installs the packed packages in small apps with pnpm, outside the repository, builds and starts them (needs the network)
npm run e2e:mock   # the mock alone, on http://127.0.0.1:4400, e.g. to point a playground at it
```

### Playgrounds

```bash
# Angular SSR playground (requires build:angular first)
npm run start:angular-ssr

# Angular SSG / static-prerender playground (requires build:angular first)
npm run start:angular-ssg
npm run start:angular-spa

# AnalogJS playgrounds — SSR, static and browser-only (require build:angular first)
npm run start:analog-ssr
npm run start:analog-ssg
npm run start:analog-spa
```

Other playgrounds under `playgrounds/` are regular npm workspaces — run them with `npm run dev --workspace=<name>`; see each playground's
README.

Every playground reads its content from the mock Localess API, so start it first in its own terminal: `npm run e2e:mock`. To use a real
space instead, replace `origin`, `spaceId` and `token` in the playground's config, as its README describes.

---

## AI Coding Agents

Each package ships its documentation for AI coding agents inside the npm package, so an agent can read the docs of the version you installed
instead of what it remembers. In 5.0.0 every package moved from one `SKILL.md` to an `AGENTS.md` with a `docs/` folder
([ADR 014](docs/decisions/014-agent-docs-in-packages.md)), and the `SKILL.md` files are gone.

### Set up your project

Agents do not search `node_modules`, so tell them about the docs. In your app's folder, run:

```bash
npx @localess/cli agents-md
```

It writes a block between `<!-- BEGIN:localess-agent-rules -->` and `<!-- END:localess-agent-rules -->` into your `AGENTS.md`: for each
`@localess/*` package in your `package.json`, its rules and an index of its doc files with paths into `node_modules` (or a pointer to its
`SKILL.md`, for a 4.x version that still ships one). It creates `CLAUDE.md` with `@AGENTS.md`, or adds that line to yours, because Claude
Code reads `CLAUDE.md`, not `AGENTS.md`; pass `--no-claude-md` to skip that.

Run it again after adding, removing or upgrading a `@localess/*` package, or add `npx @localess/cli agents-md --check` to CI to catch a
stale block. If your `AGENTS.md` or `CLAUDE.md` has `@node_modules/@localess/<pkg>/SKILL.md` lines from the 4.x setup instructions, the
command names the ones the block replaces: those files are no longer shipped, so remove the lines.

### Agent docs in this repository

| Package                  | Ships                                                                                    |
| ------------------------ | ---------------------------------------------------------------------------------------- |
| `@localess/react`        | [`AGENTS.md`](packages/react/AGENTS.md) and [`docs/`](packages/react/docs)               |
| `@localess/cli`          | [`AGENTS.md`](packages/cli/AGENTS.md) and [`docs/`](packages/cli/docs)                   |
| `@localess/schema`       | [`AGENTS.md`](packages/schema/AGENTS.md) and [`docs/`](packages/schema/docs)             |
| `@localess/client`       | [`AGENTS.md`](packages/client/AGENTS.md) and [`docs/`](packages/client/docs)             |
| `@localess/vue`          | [`AGENTS.md`](packages/vue/AGENTS.md) and [`docs/`](packages/vue/docs)                   |
| `@localess/nuxt`         | [`AGENTS.md`](packages/nuxt/AGENTS.md) and [`docs/`](packages/nuxt/docs)                 |
| `@localess/angular`      | [`AGENTS.md`](packages/angular/AGENTS.md) and [`docs/`](packages/angular/docs)           |
| `@localess/svelte`       | [`AGENTS.md`](packages/svelte/AGENTS.md) and [`docs/`](packages/svelte/docs)             |
| `@localess/astro`        | [`AGENTS.md`](packages/astro/AGENTS.md) and [`docs/`](packages/astro/docs)               |
| `@localess/richtext`     | [`AGENTS.md`](packages/richtext/AGENTS.md) and [`docs/`](packages/richtext/docs)         |
| `@localess/live-preview` | [`AGENTS.md`](packages/live-preview/AGENTS.md) and [`docs/`](packages/live-preview/docs) |
| `@localess/model`        | [`AGENTS.md`](packages/model/AGENTS.md) and [`docs/`](packages/model/docs)               |

When you change a package's public API, options or behaviour, update the agent docs it ships alongside the code (rule 6 in
[`CLAUDE.md`](CLAUDE.md)).

---

## Documentation

- [`docs/index.md`](docs/index.md) — project reference: packages, hard rules, build & test, code style
- [`docs/decisions/`](docs/decisions/) — architectural decision records (the WHY behind the hard constraints)
- [`CHANGELOG.md`](CHANGELOG.md) — release notes
- [`UPGRADING.md`](UPGRADING.md) — from 4.x to 5, step by step
- [`CLAUDE.md`](CLAUDE.md) — contributor guide for humans and AI agents working in this repo

Contributions are welcome! Please open an issue or pull request on [GitHub](https://github.com/localess/localess-js/issues).

---

## License

[MIT](LICENSE) © [Lessify](https://github.com/Lessify)
