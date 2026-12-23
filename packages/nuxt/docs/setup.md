# Setup

## Install

```bash
npm install @localess/nuxt @localess/vue
```

Nuxt 4, Node.js 24 or later. The module brings `@localess/vue` with it; install it directly too, because your code imports its types and
helpers (`LocalessSchemaProps`, `LocalessApiError`), and a package manager with strict dependencies (pnpm) does not let you import a package
you did not install.

## Configure

```typescript
// nuxt.config.ts
const preview = process.env.LOCALESS_PREVIEW === 'true';

export default defineNuxtConfig({
  modules: ['@localess/nuxt'],
  localess: {
    origin: process.env.LOCALESS_ORIGIN,
    spaceId: process.env.LOCALESS_SPACE_ID,
    serverToken: process.env.LOCALESS_TOKEN, // stays on the server
    version: preview ? 'draft' : undefined, // drafts on the preview deployment only
    enableSync: preview,
    cacheTTL: preview ? false : 300,
  },
});
```

That is the whole setup. Do not also write a Nuxt plugin that calls `Localess` from `@localess/vue`: the module installs it, and a second
install initializes everything twice.

## Options

Under the `localess` key.

| Option                                  | Type                     | Default   | What it does                                                                                                                                 |
| --------------------------------------- | ------------------------ | --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `origin`                                | `string`                 | required  | Address of your Localess instance, with protocol                                                                                             |
| `spaceId`                               | `string`                 | required  | The space's id, from its settings                                                                                                            |
| `token`                                 | `string`                 |           | **Public** token (`pub_…`), only if the browser fetches through `useLocaless()` (below)                                                      |
| `dangerouslyAllowPreviewTokenInBrowser` | `boolean`                | `false`   | Lets a Preview token be `token`, with a warning: only for a deployment that is not public (below)                                            |
| `serverToken`                           | `string`                 |           | **Secret** token, Public or Preview (`prv_…`), read only by `useLocalessServerClient()`                                                      |
| `version`                               | `'draft'`                | published | Content version the server client reads; `'draft'` needs a Preview `serverToken` (`docs/visual-editor.md`)                                   |
| `componentsDir`                         | `string`                 | none      | Folder of schema components, e.g. `'~/components/localess'` (`~` is the app folder, `app/`); unset, no folder is read (`docs/components.md`) |
| `components`                            | `Record<string, string>` | `{}`      | Schema id to a component path, relative to `componentsDir` or the project root; always wins over a file (`docs/components.md`)               |
| `fallbackComponent`                     | `string \| false`        |           | Path, as in `components`, of the component a block with no component renders; `false` renders nothing (`docs/components.md`)                 |
| `enableSync`                            | `boolean`                | `false`   | Live editing inside the Visual Editor (`docs/visual-editor.md`)                                                                              |
| `cacheTTL`                              | `number \| false`        | `300`     | Lifetime of the server client's cached responses, in **seconds**; `false` turns the cache off                                                |
| `debug`                                 | `boolean`                | `false`   | Logs each client's requests to the console                                                                                                   |
| `devtools`                              | `boolean`                | `true`    | A Localess tab in Nuxt DevTools, in development only (`docs/components.md`)                                                                  |

The build fails, with a message naming the cause, when `origin` or `spaceId` is missing. With neither token set it only warns, because a
token can arrive at run time (below); `useLocalessServerClient()` throws if it is still missing when called.

## Check the configuration

When `nuxt dev` or a build starts, the module prints how it is configured in the terminal, so a build log shows which token types and
fallback a deployment used:

```
[Localess] @localess/nuxt 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Token           not set
  Server token    Preview, can read drafts
  Version         draft
  Components      12 from ~/components/localess, 3 set by hand
  Fallback        Fallback.vue
  Visual Editor   enabled
  Cache           5 minutes (default)
  Debug           disabled (default)
```

`(default)` marks what you did not set, and `⚠` a likely mistake, such as a `componentsDir` that does not exist. A token's type is shown,
never its value. A build says `not set at build time` for a token left out of `nuxt.config.ts`: it may still arrive at run time (below).
`Version` and `Cache` are the server client's. The browser's console does not get the message.

## The two tokens

Nuxt hands one config to the server and the browser, so the module takes two tokens under different names rather than guessing where one
belongs:

|                     | `token`                             | `serverToken`                                                     |
| ------------------- | ----------------------------------- | ----------------------------------------------------------------- |
| Kind                | Public (`pub_…`)                    | Preview (`prv_…`), or Public for published content only           |
| Written to          | `runtimeConfig.public.localess`     | `runtimeConfig.localess`                                          |
| Reaches the browser | **yes**, visible in the page source | no                                                                |
| Read by             | `useLocaless()`                     | `useLocalessServerClient()`                                       |
| Reads drafts        | no                                  | yes, with a Preview token and `version: 'draft'` (option or call) |

**Set `serverToken` alone unless the browser fetches.** Server routes fetch the content and the page renders it on the server, so no token
reaches the browser. Without `token` the module still installs `@localess/vue`'s plugin, which holds the component registry, so every
`LocalessComponent` renders; only `useLocaless()` throws, naming the cause. Asset URLs need no token: build them with `useLocalessAssets()`.

Add `token` only for data fetched in the browser after the page loads (`docs/fetching.md`). Even a Public token is then readable by anyone:
it reads published content and translations only, but anyone can use it to make requests against your space.

The module checks each token's prefix, and the build fails, naming the fix, for a `token` that is not a Public token, a `serverToken` that
is neither Public nor Preview, or `version: 'draft'` with a Public `serverToken`. A `token` set at run time with
`NUXT_PUBLIC_LOCALESS_TOKEN` is checked by the module's plugin instead, so a Preview token there fails the first server render before it is
written into a page.

A deployment that is not public, such as an internal preview site behind a login or a VPN, may need drafts in the browser.
`dangerouslyAllowPreviewTokenInBrowser: true` lets a Preview token be `token` there: the build prints a warning, and so does the browser
console. Every visitor can still read the token in the page and use it to read every draft of the space, so never set it on a public site.

## Runtime config and environment variables

Nuxt writes values read from `process.env` in `nuxt.config.ts` into the server build. It also replaces each runtime config value at run time
from a matching `NUXT_` variable, so one build can serve more than one deployment:

| Option                | Variable at run time                                             |
| --------------------- | ---------------------------------------------------------------- |
| `token`               | `NUXT_PUBLIC_LOCALESS_TOKEN`                                     |
| `origin`, `spaceId`   | `NUXT_PUBLIC_LOCALESS_ORIGIN`, `NUXT_PUBLIC_LOCALESS_SPACE_ID`   |
| `enableSync`, `debug` | `NUXT_PUBLIC_LOCALESS_ENABLE_SYNC`, `NUXT_PUBLIC_LOCALESS_DEBUG` |
| `serverToken`         | `NUXT_LOCALESS_SERVER_TOKEN`                                     |
| `cacheTTL`            | `NUXT_LOCALESS_CACHE_TTL`: seconds, or `false`                   |

Nuxt parses each value, so `NUXT_LOCALESS_CACHE_TTL=false` turns the cache off and `60` sets a minute. A `cacheTTL` that is neither a number
of seconds (0 or more) nor `false` is ignored with a warning, and the server client caches for the default 300 seconds. The component
options (`componentsDir`, `components`, `fallbackComponent`) are build time only.

Because the build output holds the tokens it was built with, keep it as private as the tokens, or build without `serverToken` and set it
with `NUXT_LOCALESS_SERVER_TOKEN` where the server runs: the build then only warns.

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

Each schema becomes a type named after its id. Import schema types from the generated file (or move it under `shared/` and import it as
`#shared/...`), and `Content`, `LocalessSchemaProps` and the other SDK types from `@localess/vue`. With schemas written in code with
`@localess/schema`, use its `InferContent` instead.
