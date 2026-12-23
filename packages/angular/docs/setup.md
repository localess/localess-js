# Setup

## Install

```bash
npm install @localess/angular
```

Node.js 24 or later, Angular 22 (`@angular/core`, `@angular/common`, `@angular/compiler`, `@angular/platform-browser` and `@angular/router`
are peer dependencies). One entry point, `@localess/angular`, for the browser and the server alike.

## Tokens

Create tokens in the space's settings in Localess, under Tokens.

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
// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideLocaless, withLocalessComponents } from '@localess/angular';
import { routes } from './app.routes';
import { PageComponent } from './localess/page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideClientHydration(),
    provideLocaless(
      {
        origin: 'https://my-localess.web.app',
        spaceId: 'YOUR_SPACE_ID',
        enableSync: false, // true on the deployment editors use: docs/visual-editor.md
      },
      withLocalessComponents({
        Page: PageComponent, // eager
        Hero: () => import('./localess/hero.component').then(m => m.HeroComponent), // lazy
      })
    ),
  ],
};
```

`provideLocalessClient()` creates the client that fetches, and takes the token. Register it in `app.config.server.ts`, which only the server
and the build load. `provideLocaless()` and the component registry carry over, so do not repeat them:

```typescript
// app.config.server.ts
import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { provideLocalessClient } from '@localess/angular';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(withRoutes(serverRoutes)), provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! })],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
```

`ng build` loads this file too, so set the variable when you build as well: a static site fetches then, while an SSR build needs any valid
token, which the server reads again when it starts. The value is in no build output. To show drafts to editors, add `version: 'draft'` on
their deployment only: `docs/visual-editor.md`.

### A browser-only app

An app without server rendering has no `app.config.server.ts`, and fetches in the browser. Call `provideLocalessClient()` next to
`provideLocaless()` in `app.config.ts`, with a **Public token**, which every visitor can read:

```typescript
provideLocalessClient({ token: 'pub_…' }); // your Public token
```

With a Preview token, every visitor could read every draft of the space, so `provideLocalessClient()` throws for one in the browser.

**A browser-only app that only editors can open**, such as a preview behind a login, can still use a Preview token: set
`dangerouslyAllowPreviewTokenInBrowser: true` next to `version: 'draft'` in `provideLocalessClient()`, and the error becomes a warning in
the console. Try it with a Public token first: the Visual Editor sends the current draft of a published document to the page. Only a
document that was never published needs the Preview token: without it, it is not found. Never set the option on a public site.

An app with server rendering can do the same, to fetch in the browser what no page holds, such as search results. The browser then fetches
from Localess on every navigation too. To keep the token on the server, answer such a request from an endpoint of your own instead.

### Options of `provideLocaless()`

| Option       | Type               | What it does                                                                         |
| ------------ | ------------------ | ------------------------------------------------------------------------------------ |
| `origin`     | `string`, required | Your Localess URL, e.g. `https://my-localess.web.app`                                |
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

It throws at startup for an empty token, a Management token or one without a prefix, `version: 'draft'` with a Public token, and a Preview
token in the browser. It provides `LOCALESS_CLIENT_CONFIG`. On the server, every request (and every prerendered page) shares the client of
its `provideLocalessClient()` call, and so its cache: content changed in Localess shows up after `cacheTTL` at most. In the browser, each
app has its own client.

## Check the configuration

When the app starts in development mode, as with `ng serve`, it prints how it is configured, with `(default)` on what you did not set and
`⚠` on a likely mistake, such as no component registered:

```
[Localess] @localess/angular 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Components      12 registered
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Debug           disabled (default)

[Localess] @localess/angular 5.0.0 client

  Origin    https://my-localess.web.app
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
import { SchemaComponent } from '@localess/angular';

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
