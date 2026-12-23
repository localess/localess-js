# Setup

## Install

```bash
npm install @localess/angular
```

Node.js 24 or later, Angular 22 (`@angular/core`, `@angular/common`, `@angular/compiler` and `@angular/platform-browser` are peer
dependencies). One entry point, `@localess/angular`, for the browser and the server alike.

## Tokens

Create tokens in the space's settings in Localess, under Tokens.

| Token                | Reads                                   | Where to use it                                                |
| -------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Public (`pub_…`)     | published content and translations only | anywhere, the browser included                                 |
| Preview (`prv_…`)    | drafts and published content            | on the server only: in the browser, every visitor reads drafts |
| Management (`mgt_…`) | nothing this SDK uses                   | `@localess/cli` only, never an app                             |

`app.config.ts` is bundled into the browser, so only a Public token goes there. A Preview token goes in `app.config.server.ts`, which never
reaches the browser.

The browser fetches on every client-side navigation, so an app usually needs a token there: a Public one. In an SSR app the server may hold
a Preview token besides, or the only token (see [Fetch on the server only](#fetch-on-the-server-only)).

Keep the app's token out of the `LOCALESS_TOKEN` variable: `@localess/cli` reads it, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token. These docs use `LOCALESS_API_TOKEN` on the server.

## Two providers

`provideLocaless()` sets up rendering: the space, the components, the Visual Editor. It takes no token. `provideLocalessClient()` creates
the client that fetches, and takes the token. Register both in `app.config.ts`:

```typescript
// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideLocaless, provideLocalessClient, withLocalessComponents } from '@localess/angular';
import { routes } from './app.routes';
import { PageComponent } from './localess/page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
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
    provideLocalessClient({ token: 'YOUR_PUBLIC_TOKEN' }), // bundled into the browser
  ],
};
```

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

| Option      | Type                            | What it does                                                                         |
| ----------- | ------------------------------- | ------------------------------------------------------------------------------------ |
| `token`     | `string`, required              | A Public token in `app.config.ts`, a Preview token allowed in `app.config.server.ts` |
| `version`   | `'draft'`                       | Fetch drafts; needs a Preview token. Omitted: published content                      |
| `cacheTTL`  | `number \| false`               | Seconds a response is cached in memory; default `300`, `false` turns it off          |
| `cache`     | `ICache`                        | Your own cache, in place of the one in memory                                        |
| `timeoutMs` | `number \| false`               | Milliseconds a request may take; default `15000`                                     |
| `retry`     | `LocalessRetryOptions \| false` | Retries of a failed request; default three attempts                                  |
| `fetch`     | `typeof fetch`                  | Your own `fetch`                                                                     |
| `fetchInit` | `LocalessFetchInit`             | `fetch` options for every request                                                    |
| `debug`     | `boolean`                       | Log requests; default: the `debug` of `provideLocaless()`                            |

It throws at startup for an empty token, a Management token or one without a prefix, and `version: 'draft'` with a Public token. It provides
`LOCALESS_CLIENT_CONFIG`. On the server, every request (and every prerendered page) shares the client of its `provideLocalessClient()` call,
and so its cache: content changed in Localess shows up after `cacheTTL` at most. In the browser, each app has its own client.

## Another token on the server

In an SSR app, `provideLocalessClient()` in `app.config.server.ts` replaces the one of `app.config.ts` during server rendering, since the
server's providers come after the browser's. The browser never loads this file, so a Preview token may stay here. `provideLocaless()` and
the component registry carry over, so do not repeat them:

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

`ng build` loads this file too, so set the variable when you build as well, to any valid token: the server reads it again when it starts,
and the value is in no build output. To show drafts to editors, add `version: 'draft'` on their deployment only: `docs/visual-editor.md`.

### Fetch on the server only

Leave `provideLocalessClient()` out of `app.config.ts`, and no token is in the browser. Hydration still works, since it reads what the
server fetched (`docs/fetching.md`). But a fetch in the browser then rejects, with an error that says what to add, and a resolver fetches
there on every `routerLink` navigation. So link between pages with a plain `href`, which loads the next page from the server, or load the
URL in full from `withNavigationErrorHandler()`.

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
browser's console, and in the terminal on a server. In an SSR app whose `app.config.server.ts` has a client of its own, the terminal shows
that client, the console the browser's. The token's type is shown, never its value. In a production build they print with `debug: true`
only, and never while `ng build` prerenders.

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
