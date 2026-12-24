# AnalogJS

`@localess/angular` works under AnalogJS, which builds with Vite and Nitro instead of the Angular CLI.

| Mode                                   | `vite.config.ts`            | Who fetches, and when    | The token                              | `provideLocalessClient()` in |
| -------------------------------------- | --------------------------- | ------------------------ | -------------------------------------- | ---------------------------- |
| [SSR](#ssr-pages-rendered-on-a-server) | `prerender: { routes: [] }` | the server, on a request | on the server only                     | `app.config.server.ts`       |
| [SSG](#ssg-prerendered-pages)          | `static: true`              | the build                | in the build only                      | `app.config.server.ts`       |
| [SPA](#spa-rendered-in-the-browser)    | `ssr: false`                | the browser              | in the browser, so only a Public token | `app.config.ts`              |

With SSR and SSG the browser reads the next page's content from the next page itself, so it needs no token after a click on a `routerLink`
either: [fetching.md](fetching.md#from-the-server-to-the-browser).

This is Analog 3, where `angular()` and `nitro()` are plugins of their own: add `@analogjs/vite-plugin-angular` and
`@analogjs/vite-plugin-nitro` to your `devDependencies`. On Analog 2, `analog()` alone covers all three.

The examples take `home` as the slug of the document served at `/`, and types from `@localess/cli` ([setup.md](setup.md#generated-types)).

## SSR: pages rendered on a server

**Bundle the package for the server**, with `ssr.noExternal`, so Vite bundles its FESM2022 build instead of loading it as an external
module:

```typescript
// vite.config.ts
import analog from '@analogjs/platform';
import angular from '@analogjs/vite-plugin-angular';
import nitro from '@analogjs/vite-plugin-nitro';
import { defineConfig } from 'vite';

export default defineConfig({
  ssr: { noExternal: ['@localess/angular'] },
  plugins: [analog({ prerender: { routes: [] } }), angular(), nitro()],
});
```

**`prerender: { routes: [] }` keeps `/` on the server.** By default Analog writes `/` to a file in the build, with SSR too: the home page
would show the content of the last build until the next one, and answer without a request to Localess.

`app.config.ts` sets up rendering, for the server and the browser. It is bundled into the browser, so it holds no token:

```typescript
// src/app/app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { withComponentInputBinding } from '@angular/router';
import { provideFileRouter } from '@analogjs/router';
import { provideLocaless, withLocalessComponents } from '@localess/angular';
import { PageComponent } from './localess/page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideFileRouter(withComponentInputBinding()),
    provideClientHydration(),
    provideLocaless(
      {
        origin: 'https://my-localess.web.app',
        spaceId: 'YOUR_SPACE_ID',
        enableSync: import.meta.env['VITE_LOCALESS_PREVIEW'] === 'true', // set in the build of the deployment editors use
      },
      withLocalessComponents({
        Page: PageComponent, // eager
        Hero: () => import('./localess/hero.component').then(m => m.HeroComponent), // lazy
      })
    ),
  ],
};
```

`app.config.server.ts` adds the client that fetches, with the token. It keeps Analog's own `provideServerRendering()`, from
`@angular/platform-server` and without arguments: an Analog app has no `app.routes.server.ts`.

```typescript
// src/app/app.config.server.ts
import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering } from '@angular/platform-server';
import { provideLocalessClient } from '@localess/angular';
import { appConfig } from './app.config';

const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(), provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! })],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
```

To show drafts to editors, on their deployment only: [visual-editor.md](visual-editor.md#drafts).

One catch-all page serves every document, `/` included. Two things differ from an Angular CLI app:

- **It reads the URL from the router state.** The resolver's `ActivatedRouteSnapshot` has empty `url` and `params`; take the segments from
  the second argument, the `RouterStateSnapshot`.
- **It sets the status with `injectResponse()`.** AnalogJS does not provide `RESPONSE_INIT`, so with that token a missing page would answer
  `200`. So would every page during an outage, empty, if the resolver threw on the server.

```typescript
// src/app/pages/[...slug].page.ts
import { Component, inject, input } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import type { RouteMeta } from '@analogjs/router';
import { injectResponse } from '@analogjs/router/tokens';
import { Content, LocalessApiError, LocalessContentService, LocalessDocument } from '@localess/angular';
import type { Page } from '../../../.localess/localess';

const contentResolver: ResolveFn<Content<Page> | undefined> = async (_route, state) => {
  const contentService = inject(LocalessContentService);
  const response = injectResponse(); // before the first `await`; null in the browser
  const slug = state.url.split(/[?#]/)[0].split('/').filter(Boolean).join('/') || 'home';
  try {
    return await contentService.contentBySlug<Page>(slug, { resolveLink: true });
  } catch (error) {
    const missing = error instanceof LocalessApiError && error.status === 404;
    if (!missing && !response) throw error; // in the browser
    if (response) response.statusCode = missing ? 404 : 500;
    return undefined; // render your 404 or error page
  }
};

export const routeMeta: RouteMeta = { resolve: { content: contentResolver } };

@Component({
  selector: 'app-slug',
  imports: [LocalessDocument],
  template: `
    @if (content(); as content) {
      <ll-document [document]="content" />
    } @else {
      <h1>This page is not available</h1>
    }
  `,
})
export default class SlugPage {
  readonly content = input<Content<Page>>();
}
```

With the locale in the URL, check it against your own list ([fetching.md](fetching.md#the-locale-in-the-url)), and send `/` to the default
one with `nitro({ routeRules: { '/': { redirect: '/en' } } })`.

## SSG: prerendered pages

With `static: true` there is no server at request time: the build fetches, and writes the pages to `dist/analog/public`. The files are those
of SSR, but for `vite.config.ts`, which lists the routes. It runs in plain Node, with no Angular injector, so it uses a client of its own:
`localessClient` from `@localess/client`, a dependency of `@localess/angular`. Add it to your `package.json` to import it:

```typescript
// vite.config.ts
import analog from '@analogjs/platform';
import angular from '@analogjs/vite-plugin-angular';
import nitro from '@analogjs/vite-plugin-nitro';
import { localessClient } from '@localess/client';
import { defineConfig } from 'vite';

const client = localessClient({
  origin: 'https://my-localess.web.app',
  spaceId: 'YOUR_SPACE_ID',
  token: process.env['LOCALESS_API_TOKEN']!,
});

export default defineConfig({
  ssr: { noExternal: ['@localess/angular'] },
  plugins: [
    analog({
      static: true,
      prerender: {
        routes: async () => {
          const links = await client.getLinks({ kind: 'document' });
          return ['/', ...Object.values(links).map(link => `/${link.fullSlug}`)];
        },
      },
    }),
    angular(),
    nitro({ prerender: { failOnError: true } }),
  ],
});
```

- **List `/` yourself**, as above: `getLinks()` returns documents, so it has `/home` but not `/`. Keep `/home` too: `findLink` returns it
  for a link to the home document.
- **With the locale in the URL**, list every page once per locale, and each locale's own home page: `/de`, `/de/home`, `/de/blog/a`. The
  client does not list a space's locales: keep that list in your app. Keep `/` in the list, with the `routeRules` redirect of SSR.
- **Keep `failOnError: true`**: without it, a page that could not be fetched is only logged, and the build succeeds without that page.
- A document published after the build needs a new build. Have your host answer `404` for a page the build did not write, not the home page
  with `200`: the browser would look for the page's content there.
- **Rebuild on publish:** in Localess, in your space's Developers → Webhooks, add a webhook with your host's build hook as its URL and the
  events `content.published`, `content.unpublished` and `translation.published`. `content.changed` also tells you of a deleted or moved
  page, but comes with every saved draft too.
- The site is still a live Angular app after it loads, so the Visual Editor works on it.

## SPA: rendered in the browser

With `ssr: false`, Analog builds a browser-only app into `dist/`. It has no server, so leave out the `nitro()` plugin, `main.server.ts` and
`app.config.server.ts`:

```typescript
// vite.config.ts
import analog from '@analogjs/platform';
import angular from '@analogjs/vite-plugin-angular';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [analog({ ssr: false, prerender: { routes: [] } }), angular()],
});
```

The browser fetches, so `provideLocalessClient()` goes in `app.config.ts`, with a **Public token**, which every visitor can read:

```typescript
// src/app/app.config.ts
import { ApplicationConfig } from '@angular/core';
import { withComponentInputBinding } from '@angular/router';
import { provideFileRouter } from '@analogjs/router';
import { provideLocaless, provideLocalessClient, withLocalessComponents } from '@localess/angular';
import { PageComponent } from './localess/page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideFileRouter(withComponentInputBinding()),
    provideLocaless(
      {
        origin: 'https://my-localess.web.app',
        spaceId: 'YOUR_SPACE_ID',
        enableSync: import.meta.env['VITE_LOCALESS_PREVIEW'] === 'true', // set in the build of the deployment editors use
      },
      withLocalessComponents({ Page: PageComponent })
    ),
    provideLocalessClient({ token: 'pub_…' }), // your Public token
  ],
};
```

The host must answer every path it has no file for with `index.html`.

No server answers `404` or `500` for such an app, so it tells a missing page from an outage itself. Let the resolver return which it is,
instead of rejecting, which would cancel the navigation:

```typescript
// src/app/pages/[...slug].page.ts
import { Component, inject, input } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import type { RouteMeta } from '@analogjs/router';
import { LocalessApiError, LocalessContentService, LocalessDocument, type Content } from '@localess/angular';
import type { Page } from '../../../.localess/localess';

type PageState = { kind: 'content'; content: Content<Page> } | { kind: 'not-found' } | { kind: 'error' };

const pageResolver: ResolveFn<PageState> = async (_route, state) => {
  const contentService = inject(LocalessContentService);
  const slug = state.url.split(/[?#]/)[0].split('/').filter(Boolean).join('/') || 'home';
  try {
    return { kind: 'content', content: await contentService.contentBySlug<Page>(slug, { resolveLink: true }) };
  } catch (error) {
    return { kind: error instanceof LocalessApiError && error.status === 404 ? 'not-found' : 'error' };
  }
};

export const routeMeta: RouteMeta = { resolve: { page: pageResolver } };

@Component({
  selector: 'app-slug',
  imports: [LocalessDocument],
  template: `
    @let state = page();
    @switch (state.kind) {
      @case ('content') {
        <ll-document [document]="state.content" />
      }
      @case ('not-found') {
        <h1>404: there is no page here</h1>
      }
      @case ('error') {
        <p role="alert">The content could not be loaded. Try again later.</p>
      }
    }
  `,
})
export default class SlugPage {
  readonly page = input.required<PageState>();
}
```

A Public token reads published content only. In the Visual Editor the page therefore starts from the published content, and shows the draft
a moment later, when the editor sends its current state. A document that was never published stays a missing page. For a site that only
editors can open: [setup.md](setup.md#a-preview-token-in-the-browser).
