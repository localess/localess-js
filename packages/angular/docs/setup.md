# Setup

## Install

```bash
npm install @localess/angular
```

Node.js 24.15 or later, which Angular 22 needs, and Angular 22 (`@angular/core`, `@angular/common`, `@angular/compiler`,
`@angular/platform-browser` and `@angular/router` are peer dependencies). One entry point, `@localess/angular`, for the browser and the
server alike.

## Tokens

Create tokens in Localess, in your space's Settings → Access Tokens.

| Token                | Reads                                   | Where to use it                                                            |
| -------------------- | --------------------------------------- | -------------------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations only | anywhere, the browser included                                             |
| Preview (`prv_…`)    | drafts and published content            | on a server or in a build only: in the browser, every visitor reads drafts |
| Management (`mgt_…`) | nothing this SDK uses                   | `@localess/cli` only, never an app                                         |

Where the token goes depends on where the app renders:

| App                               | `provideLocalessClient({ token })` in | Token in the browser |
| --------------------------------- | ------------------------------------- | -------------------- |
| SSR, rendered on request          | `app.config.server.ts`                | never                |
| SSG, prerendered by the build     | `app.config.server.ts`                | never                |
| SPA, rendered in the browser only | `app.config.ts`                       | yes: a Public token  |

`app.config.ts` is bundled into the browser, `app.config.server.ts` never is. With server rendering the browser needs no token, not even
after a click on a `routerLink`: it reads what the server fetched for the next page from that page (`docs/fetching.md`).

Keep the app's token out of the `LOCALESS_TOKEN` variable: `@localess/cli` reads it, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token. These docs use `LOCALESS_API_TOKEN` on the server.

## Two providers

`provideLocaless()` sets up rendering: the space, the components, the Visual Editor. It takes no token. Register it in `app.config.ts`, for
the server and the browser:

```typescript
// app.config.ts (one of the providers)
provideLocaless(
  { origin: 'https://cms.example.com', spaceId: 'YOUR_SPACE_ID', enableSync: environment.preview },
  withLocalessComponents({
    Page: PageComponent, // eager
    Hero: () => import('./localess/hero.component').then(m => m.HeroComponent), // lazy
  })
);
```

`provideLocalessClient()` creates the client that fetches, and takes the token. Register it in `app.config.server.ts`, which only the server
and the build load, or, in a browser-only app, next to `provideLocaless()`:

```typescript
// app.config.server.ts, with SSR and SSG
provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! });

// app.config.ts, in an SPA only
provideLocalessClient({ token: 'pub_…' }); // your Public token
```

The complete files, with the routes, for SSR, SSG and an SPA: [angular-cli.md](angular-cli.md) and [analog.md](analog.md).

### A Preview token in the browser

With a Preview token, every visitor could read every draft of the space, so `provideLocalessClient()` throws for one in the browser.

**A browser-only app that only editors can open**, such as a preview behind a login, can still use a Preview token: set
`dangerouslyAllowPreviewTokenInBrowser: true` next to `version: 'draft'` in `provideLocalessClient()`, and the error becomes a warning in
the console. Try it with a Public token first: the Visual Editor sends the current draft of a published document to the page. Only a
document that was never published needs the Preview token: without it, it is not found. Never set the option on a public site.

### Something a visitor asks for later, with SSR or SSG

Results that no page holds, such as those of a search: answer them from an endpoint on your own server (a route in Express's `server.ts`
with the Angular CLI, a file in `src/server/routes/` with Analog), which fetches with a client of its own from `localessClient()`. Never
call `provideLocalessClient()` in `app.config.ts` for it: that puts a token in the browser, which only an SPA has, and the browser would
then fetch from Localess on every navigation too. A prerendered site has no server: write such data to a file in the build, such as a search
index, or answer from an endpoint you host elsewhere.

### Options of `provideLocaless()`

| Option       | Type               | What it does                                                                         |
| ------------ | ------------------ | ------------------------------------------------------------------------------------ |
| `origin`     | `string`, required | Your Localess URL, e.g. `https://cms.example.com`                                    |
| `spaceId`    | `string`, required | The space ID, from the space's settings                                              |
| `enableSync` | `boolean`          | Load the Visual Editor sync script, once the app is stable (`docs/visual-editor.md`) |
| `debug`      | `boolean`          | Turn on the sync script's own messages, and the client's log of its requests         |

It throws at startup when `origin` or `spaceId` is empty. It provides `LocalessContentService`, `LocalessTranslationService`,
`LocalessAssetService`, `LocalessClientService`, `LocalessSyncService` and `LocalessComponentResolver`, the `LOCALESS_CONFIG` and
`LOCALESS_SYNC_READY` injection tokens, and Angular's `IMAGE_LOADER` for `NgOptimizedImage` (`docs/content-helpers.md`). Asset URLs work
with `provideLocaless()` alone: they carry no token.

### Options of `provideLocalessClient()`

`origin` and `spaceId` come from `provideLocaless()`, which it needs. The rest are the options of `localessClient()`:

| Option                                  | Type                            | What it does                                                                         |
| --------------------------------------- | ------------------------------- | ------------------------------------------------------------------------------------ |
| `token`                                 | `string`, required              | In `app.config.server.ts`; a Public one in the `app.config.ts` of a browser-only app |
| `version`                               | `'draft'`                       | Fetch drafts; needs a Preview token. Omitted: published content                      |
| `cacheTTL`                              | `number \| false`               | Seconds a response is cached in memory; default `300`, `false` turns it off          |
| `cache`                                 | `ICache`                        | Your own cache, in place of the one in memory                                        |
| `timeoutMs`                             | `number \| false`               | Milliseconds a request may take; default `15000`                                     |
| `retry`                                 | `LocalessRetryOptions \| false` | Retries of a failed request; default three attempts                                  |
| `fetch`                                 | `typeof fetch`                  | Your own `fetch`                                                                     |
| `fetchInit`                             | `LocalessFetchInit`             | `fetch` options for every request                                                    |
| `debug`                                 | `boolean`                       | Log requests; default: the `debug` of `provideLocaless()`                            |
| `dangerouslyAllowPreviewTokenInBrowser` | `boolean`                       | Accept a Preview token in the browser, on a site only editors can open (above)       |

It throws, in `ng build` and at the first request to a server, for an empty token, a Management token or one without a prefix,
`version: 'draft'` with a Public token, and a Preview token in the browser. It provides `LOCALESS_CLIENT_CONFIG`. On the server, every
request (and every prerendered page) shares the client of its `provideLocalessClient()` call, and so its cache: content changed in Localess
shows up after `cacheTTL` at most, a little later in a browser-only app or behind a CDN (`docs/fetching.md`). In the browser, each app has
its own client.

## Check the configuration

When the app starts in development mode, as with `ng serve`, it prints how it is configured, with `(default)` on what you did not set and
`⚠` on a likely mistake, such as no component registered:

```
[Localess] @localess/angular 5.0.0

  Origin          https://cms.example.com
  Space           your-space-id
  Components      12 registered
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Debug           disabled (default)

[Localess] @localess/angular 5.0.0 client

  Origin    https://cms.example.com
  Space     your-space-id
  Token     Public, published content only
  Version   published (default)
  Cache     5 minutes (default)
  Debug     disabled (default)
```

The first is `provideLocaless()`, the second `provideLocalessClient()`. Each prints once where the app runs: as a collapsed group in the
browser's console, and in the terminal on a server, so the client of `app.config.server.ts` prints in the terminal only. The token's type is
shown, never its value. In a production build they print with `debug: true` only, and never while `ng build` prerenders.

## Register components: `withLocalessComponents(components, fallback?)`

The trailing arguments of `provideLocaless()` are features, as with `provideRouter()`; `withLocalessComponents()` is the only one. It maps
each schema id, the `_schema` of a block, to the component that renders it:

- **Keys** are the schema ids as written in Localess (`Hero`, `docArticle`), matched exactly.
- **Values** are a component class (bundled with the app) or a loader, `() => import('./x.component').then(m => m.X)`, loaded the first time
  a block of that schema renders and cached after that.
- **Every value, and the fallback, extends `SchemaComponent<T>`** (`docs/components.md`); anything else is a type error.
- **`fallback`** is what a block whose schema has no component renders: your component, or nothing with `false`. Without it, a message
  naming the schema renders, also logged as a console warning. To keep the message for the people who edit the site, set `false` in the
  public build only.

```typescript
import { Component } from '@angular/core';
import { SchemaComponent, withLocalessComponents } from '@localess/angular';

@Component({ selector: 'app-unknown-block', template: `Unknown block: {{ data()._schema }}` })
export class UnknownBlockComponent extends SchemaComponent {}

withLocalessComponents({ Page: PageComponent }, UnknownBlockComponent);
```

## Generated types

```bash
npx @localess/cli login          # once: origin, space ID and a Management token
npx @localess/cli type generate  # writes .localess/localess.d.ts
```

One type per schema, to pass as the generic of `contentBySlug<Page>()` and `SchemaComponent<Page>`. With schemas defined in code,
`InferContent` from `@localess/schema` gives the same types.
