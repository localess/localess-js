# Setup

## Install

```bash
npm install @localess/nuxt @localess/vue
```

Nuxt 4, Node.js 24 or later. The module brings `@localess/vue` with it; install it directly too, because your code imports its types and
helpers (`LocalessSchemaProps`, `LocalessApiError`), and a package manager with strict dependencies (pnpm) does not let you import a package
you did not install.

Install TypeScript too, which a new Nuxt 4 app does not have: Vue needs it to read `defineProps<LocalessSchemaProps<Page>>()`, and without
it the build stops with "Failed to load TypeScript, which is required for resolving imported types".

```bash
npm install -D typescript
```

## Configure

```typescript
// nuxt.config.ts
const preview = process.env.LOCALESS_PREVIEW === 'true';

export default defineNuxtConfig({
  modules: ['@localess/nuxt'],
  localess: {
    origin: process.env.LOCALESS_ORIGIN!,
    spaceId: process.env.LOCALESS_SPACE_ID!,
    token: process.env.LOCALESS_API_TOKEN, // stays on the server
    componentsDir: '~/components/localess', // hero-banner.vue serves the schema HeroBanner
    version: preview ? 'draft' : undefined, // drafts on the preview deployment only
    enableSync: preview,
    cacheTTL: preview ? false : 300,
  },
});
```

That is the whole setup. Do not also call `defineLocaless()` from `@localess/vue`: the module does, on the server and in the browser, and a
second call replaces its components.

## Options

Under the `localess` key.

| Option              | Type                     | Default   | What it does                                                                                                                                 |
| ------------------- | ------------------------ | --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`            | `string`                 | required  | Address of your Localess instance, with protocol                                                                                             |
| `spaceId`           | `string`                 | required  | The space's id, from its settings                                                                                                            |
| `token`             | `string`                 |           | Token `useLocalessServerClient()` fetches with: Preview (`prv_…`), or Public (`pub_…`) for published content only (below)                    |
| `version`           | `'draft'`                | published | Content version the server client reads; `'draft'` needs a Preview `token` (`docs/visual-editor.md`)                                         |
| `componentsDir`     | `string`                 | none      | Folder of schema components, e.g. `'~/components/localess'` (`~` is the app folder, `app/`); unset, no folder is read (`docs/components.md`) |
| `components`        | `Record<string, string>` | `{}`      | Schema id to a component path, relative to `componentsDir` or the project root (no `~`); always wins over a file (`docs/components.md`)      |
| `fallbackComponent` | `string \| false`        |           | Path, as in `components` (no `~`), of what a block with no component renders; `false` renders nothing (`docs/components.md`)                 |
| `enableSync`        | `boolean`                | `false`   | Live editing inside the Visual Editor (`docs/visual-editor.md`)                                                                              |
| `cacheTTL`          | `number \| false`        | `300`     | Lifetime of the server client's cached responses, in **seconds**; `false` turns the cache off                                                |
| `debug`             | `boolean`                | `false`   | Logs the server client's requests, and turns on the sync script's messages. Failed requests are printed without it                           |
| `devtools`          | `boolean`                | `true`    | A Localess tab in Nuxt DevTools, in development only (`docs/components.md`)                                                                  |

The build fails, with a message naming the cause, when `origin` or `spaceId` is missing. A missing `token` does not fail it, because the
token can arrive at run time (below): `useLocalessServerClient()` throws if it is still missing when called.

`nuxt prepare`, which projects run after every install to write their types, checks none of this: a fresh clone installs before it has its
environment variables.

## Check the configuration

When `nuxt dev` or a build starts, the module prints how it is configured in the terminal, so a build log shows which type of token and
which fallback a deployment used:

```
[Localess] @localess/nuxt 5.0.0

  Origin          https://cms.example.com
  Space           your-space-id
  Token           Preview, can read drafts
  Version         draft
  Components      12 from ~/components/localess, 3 set by hand
  Fallback        Fallback.vue
  Visual Editor   enabled
  Cache           5 minutes (default)
  Debug           disabled (default)
```

`(default)` marks what you did not set, and `⚠` a likely mistake, such as a `componentsDir` that does not exist. A token's type is shown,
never its value. A build says `not set at build time` for a `token` left out of `nuxt.config.ts`: it may still arrive at run time (below).
`Token`, `Version` and `Cache` are the server client's. The browser's console does not get the message.

## The token

Create tokens in Localess, in your space's Settings → Access Tokens.

| Token                | Reads                                   | Where to use it                                                |
| -------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations only | anywhere, the browser included                                 |
| Preview (`prv_…`)    | drafts and published content            | on the server only: in the browser, every visitor reads drafts |
| Management (`mgt_…`) | nothing this SDK uses                   | `@localess/cli` only, never an app                             |

`token` takes a Public or a Preview token. The module writes it to `runtimeConfig.localess`, which Nuxt never sends to the browser, and only
`useLocalessServerClient()` reads it. The rest of the setup needs no token: components, asset URLs and live editing work without one, so
nothing in what a visitor downloads can read your space.

The build fails, naming the fix, for a Management token, for a value without a prefix (a token from before Localess 5.0.0), and for
`version: 'draft'` with a Public token.

With SSR and SSG no token is in the browser. Only an SPA has one, a Public token in a client of its own: `docs/nuxt.md`. `localessClient()`
throws for a Preview token there.

Keep the app's token out of `LOCALESS_TOKEN`: `@localess/cli` reads that variable, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token. These docs use `LOCALESS_API_TOKEN`.

## Runtime config and environment variables

Nuxt writes values read from `process.env` in `nuxt.config.ts` into the server build. It also replaces each runtime config value at run time
from a matching `NUXT_` variable, so one build can serve more than one deployment:

| Option                | Variable at run time                                             |
| --------------------- | ---------------------------------------------------------------- |
| `origin`, `spaceId`   | `NUXT_PUBLIC_LOCALESS_ORIGIN`, `NUXT_PUBLIC_LOCALESS_SPACE_ID`   |
| `enableSync`, `debug` | `NUXT_PUBLIC_LOCALESS_ENABLE_SYNC`, `NUXT_PUBLIC_LOCALESS_DEBUG` |
| `token`               | `NUXT_LOCALESS_TOKEN`                                            |
| `version`             | `NUXT_LOCALESS_VERSION`: `draft`, or empty for published content |
| `cacheTTL`            | `NUXT_LOCALESS_CACHE_TTL`: seconds, or `false`                   |

Nuxt parses each value, so `NUXT_LOCALESS_CACHE_TTL=false` turns the cache off and `60` sets a minute. A `cacheTTL` that is neither a number
of seconds (0 or more) nor `false` is ignored with a warning, and the server client caches for the default 300 seconds. A `version` other
than `draft` or empty is ignored with a warning too, and it reads published content. The component options (`componentsDir`, `components`,
`fallbackComponent`) are build time only.

Your own `runtimeConfig.localess` and `runtimeConfig.public.localess` keys are kept next to the module's. For a key both set, the option
under `localess` wins.

Because the build output holds the token it was built with, keep it as private as the token, or build without `token` and set it with
`NUXT_LOCALESS_TOKEN` where the server runs.

Write the name exactly: with `NUXT_PUBLIC_` in front, Nuxt puts a value in what the browser downloads. `NUXT_PUBLIC_LOCALESS_TOKEN` is only
for the Public token of an SPA (`docs/nuxt.md`).

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

`login` adds `.localess` to `.gitignore`, so a fresh clone and your CI run `type generate` themselves
([how](https://github.com/localess/localess-js/blob/main/packages/cli/docs/types.md)).

Each schema becomes a type named after its id. Import schema types from the generated file (or move it under `shared/` and import it as
`#shared/...`), and `Content`, `LocalessSchemaProps` and the other SDK types from `@localess/vue`. With schemas written in code with
`@localess/schema`, use its `InferContent` instead.
