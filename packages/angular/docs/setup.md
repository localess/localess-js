# Setup

## Install

```bash
npm install @localess/angular
```

Node.js 24 or later, Angular 22 (`@angular/core`, `@angular/common`, `@angular/compiler` and `@angular/platform-browser` are peer
dependencies). One entry point, `@localess/angular`, for the browser and the server alike.

## Tokens

Create tokens in the space's settings in Localess, under Tokens.

| Token                | Reads                               | Where it may go                                              |
| -------------------- | ----------------------------------- | ------------------------------------------------------------ |
| Public               | published content and translations  | `app.config.ts`, which is bundled into the browser           |
| Preview              | drafts as well (`version: 'draft'`) | `app.config.server.ts` only, which never reaches the browser |
| Management (`mgt_…`) | nothing through this SDK            | `@localess/cli` only                                         |

An SSR app needs a token in the browser too: the first page arrives with the server's content, but each client-side navigation after it
fetches in the browser. So the browser configuration always holds a Public token, and the server may hold a Preview token.

Keep the app's token out of the `LOCALESS_TOKEN` variable: `@localess/cli` reads it, with `LOCALESS_SPACE` and `LOCALESS_ORIGIN`, as its
Management token. These docs use `LOCALESS_API_TOKEN` on the server.

## `provideLocaless()`

Register it once in `app.config.ts`, with the components that render your schemas:

```typescript
// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideLocaless, withLocalessComponents } from '@localess/angular';
import { routes } from './app.routes';
import { PageComponent } from './localess/page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideLocaless(
      {
        origin: 'https://my-localess.web.app',
        spaceId: 'YOUR_SPACE_ID',
        token: 'YOUR_PUBLIC_TOKEN', // bundled into the browser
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

In an SSR app, register it again in `app.config.server.ts`. The server's providers come after the browser's, so its configuration wins
during server rendering. The component registry carries over from `app.config.ts`, so pass only the options:

```typescript
// app.config.server.ts
import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { provideLocaless } from '@localess/angular';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    provideLocaless({
      origin: process.env['LOCALESS_ORIGIN']!,
      spaceId: process.env['LOCALESS_SPACE_ID']!,
      token: process.env['LOCALESS_API_TOKEN']!, // a Preview token stays here
    }),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
```

### Options

| Option                                  | Type               | What it does                                                                                                             |
| --------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `origin`                                | `string`, required | Your Localess URL, e.g. `https://my-localess.web.app`                                                                    |
| `spaceId`                               | `string`, required | The space ID, from the space's settings                                                                                  |
| `token`                                 | `string`, required | A Public token in `app.config.ts`, a Preview token allowed in `app.config.server.ts`                                     |
| `version`                               | `'draft'`          | Fetch drafts; needs a Preview token. Omitted: published content                                                          |
| `dangerouslyAllowPreviewTokenInBrowser` | `boolean`          | Let a Preview token run in the browser, with a warning: only for a deployment that is not public, never on a public site |
| `enableSync`                            | `boolean`          | Load the Visual Editor sync script, once the app is stable (`docs/visual-editor.md`)                                     |
| `cacheTTL`                              | `number \| false`  | Seconds a response is cached in memory; default `300`, `false` turns it off                                              |
| `debug`                                 | `boolean`          | Log requests, and turn on the sync script's own messages                                                                 |

On the server, every request (and every prerendered page) shares the client of its `provideLocaless()` call, and so its cache: content
changed in Localess shows up after `cacheTTL` at most. In the browser, each app has its own client.

`provideLocaless()` throws at startup when `origin`, `spaceId` or `token` is empty. It provides `LocalessContentService`,
`LocalessTranslationService`, `LocalessAssetService`, `LocalessClientService`, `LocalessSyncService` and `LocalessComponentResolver`, the
`LOCALESS_CONFIG` and `LOCALESS_SYNC_READY` injection tokens, and Angular's `IMAGE_LOADER` for `NgOptimizedImage`
(`docs/content-helpers.md`).

## Check the configuration

When the app starts in development mode, as with `ng serve`, it prints how it is configured, with `(default)` on what you did not set and
`⚠` on a likely mistake, such as no component registered:

```
[Localess] @localess/angular 5.0.0

  Origin          https://my-localess.web.app
  Space           your-space-id
  Token           Public, published content only
  Version         published (default)
  Components      12 registered
  Fallback        message naming the schema (default)
  Visual Editor   enabled
  Cache           5 minutes (default)
  Debug           disabled (default)
```

It prints once where the app runs: as a collapsed group in the browser's console, and in the terminal on a server. In an SSR app whose
`app.config.server.ts` has its own `provideLocaless()`, the terminal shows the server's options, the console the browser's. It shows the
token's type, never its value. In a production build it prints with `debug: true` only, and never while `ng build` prerenders.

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
