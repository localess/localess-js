# Angular CLI

| Mode                                   | `angular.json`         | Who fetches, and when    | The token                              | `provideLocalessClient()` in |
| -------------------------------------- | ---------------------- | ------------------------ | -------------------------------------- | ---------------------------- |
| [SSR](#ssr-pages-rendered-on-a-server) | `outputMode: "server"` | the server, on a request | on the server only                     | `app.config.server.ts`       |
| [SSG](#ssg-prerendered-pages)          | `outputMode: "static"` | the build                | in the build only                      | `app.config.server.ts`       |
| [SPA](#spa-rendered-in-the-browser)    | no `server`, no `ssr`  | the browser              | in the browser, so only a Public token | `app.config.ts`              |

With SSR and SSG the browser reads the next page's content from the next page itself, so it needs no token after a click on a `routerLink`
either: [fetching.md](fetching.md#from-the-server-to-the-browser).

The examples take `home` as the slug of the document served at `/`, and types from `@localess/cli` ([setup.md](setup.md#generated-types)).

## SSR: pages rendered on a server

`app.config.ts` sets up rendering, for the server and the browser. It is bundled into the browser, so it holds no token:

```typescript
// src/app/app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideLocaless, withLocalessComponents } from '@localess/angular';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { PageComponent } from './localess/page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideClientHydration(),
    provideLocaless(
      {
        origin: 'https://cms.example.com',
        spaceId: 'YOUR_SPACE_ID',
        enableSync: environment.preview, // true on the deployment editors use: visual-editor.md
      },
      withLocalessComponents({
        Page: PageComponent, // eager
        Hero: () => import('./localess/hero.component').then(m => m.HeroComponent), // lazy
      })
    ),
  ],
};
```

`app.config.server.ts` adds the client that fetches, with the token. Only the server and the build load this file. `provideLocaless()` and
the component registry carry over, so do not repeat them:

```typescript
// src/app/app.config.server.ts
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

`ng build` loads this file too, so set the variable when you build as well: an SSR build needs any valid token, which the server reads again
when it starts. The value is in no build output. To show drafts to editors, on their deployment only:
[visual-editor.md](visual-editor.md#drafts).

```typescript
// src/app/app.routes.server.ts
import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [{ path: '**', renderMode: RenderMode.Server }];
```

One wildcard route serves every document, `/` included. Its resolver fetches, and sets the status of the page:

```typescript
// src/app/app.routes.ts
import { inject, RESPONSE_INIT } from '@angular/core';
import { ResolveFn, Routes } from '@angular/router';
import { Content, LocalessApiError, LocalessContentService } from '@localess/angular';
import type { Page } from '../../.localess/localess';
import { SlugComponent } from './slug.component';

const contentResolver: ResolveFn<Content<Page> | undefined> = async route => {
  const contentService = inject(LocalessContentService);
  const response = inject(RESPONSE_INIT); // before the first `await`; null in the browser and in a prerender
  const slug = route.url.map(segment => segment.path).join('/') || 'home';
  try {
    return await contentService.contentBySlug<Page>(slug, { resolveLink: true });
  } catch (error) {
    const missing = error instanceof LocalessApiError && error.status === 404;
    if (!missing && !response) throw error; // in the browser, and in a prerender, whose build it stops
    if (response) response.status = missing ? 404 : 500;
    return undefined; // render your 404 or error page
  }
};

export const routes: Routes = [{ path: '**', component: SlugComponent, resolve: { content: contentResolver } }];
```

```typescript
// src/app/slug.component.ts: withComponentInputBinding() passes the resolved content as an input
import { Component, input } from '@angular/core';
import { Content, LocalessDocument } from '@localess/angular';
import type { Page } from '../../.localess/localess';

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
export class SlugComponent {
  readonly content = input<Content<Page>>();
}
```

Why the resolver answers `404` and `500` instead of throwing: [fetching.md](fetching.md#slugs-and-missing-pages). With the locale in the
URL: [fetching.md](fetching.md#the-locale-in-the-url).

### Starting the server

```bash
LOCALESS_API_TOKEN=pub_… NG_ALLOWED_HOSTS=www.example.com node dist/<project>/server/server.mjs
```

- **Angular's server answers `400` for a host name it does not know**, `localhost` included. List yours in `NG_ALLOWED_HOSTS`, or in
  `angular.json` under the build option `security.allowedHosts`. To try the build on your computer: `NG_ALLOWED_HOSTS=localhost`.
- **A wrong token does not stop the server from starting.** An empty one, a Management token, or a Public token with `version: 'draft'`
  makes every page answer `500`, from the first request on. `ng build` stops for the same mistake, so build with the variables the server
  gets, and open a page after each deploy.

Every page view is one page rendered on the server, a click on a `routerLink` included: `cacheTTL` keeps most of them from reaching
Localess.

## SSG: prerendered pages

With `outputMode: "static"` there is no server at request time: the build fetches, and writes each URL's HTML file. The files are those of
SSR, but for two changes. In `angular.json`, keep `"server": "src/main.server.ts"`, which drives prerendering, and remove `ssr.entry`.

And `app.routes.server.ts` lists the pages. `getPrerenderParams()` runs in Angular's injector, so it can ask `LocalessContentService` for
the space's documents:

```typescript
// src/app/app.routes.server.ts
import { inject } from '@angular/core';
import { PrerenderFallback, RenderMode, ServerRoute } from '@angular/ssr';
import { LocalessContentService } from '@localess/angular';

export const serverRoutes: ServerRoute[] = [
  {
    path: '**',
    renderMode: RenderMode.Prerender,
    fallback: PrerenderFallback.None,
    async getPrerenderParams() {
      const links = await inject(LocalessContentService).links({ kind: 'document' });
      return [{ '**': '' }, ...Object.values(links).map(link => ({ '**': link.fullSlug }))]; // { '**': '' } is `/`
    },
  },
];
```

- **List `/` yourself**, as above: `links()` returns documents, so it has `/home` but not `/`, and without it the site has no `index.html`.
  Keep `/home` too: `findLink` returns it for a link to the home document.
- **With the locale in the URL**, list every page once per locale, and each locale's own home page: `de`, `de/home`, `de/blog/a`. The client
  does not list a space's locales: keep that list in your app. For `/`, add `{ path: '', redirectTo: 'en', pathMatch: 'full' }` to `routes`
  and `{ path: '', renderMode: RenderMode.Prerender }` to `serverRoutes`: the build writes a page that sends the browser on.
- `PrerenderFallback.None` makes a page the build did not write a 404. Have your host answer `404` for it, not the home page with `200`: the
  browser would look for the page's content there. A document published after the build needs a new build, as in any static site. Do not use
  `PrerenderFallback.Client`: the browser would render the page, and need a token to fetch it.
- **Your own 404 page:** the build writes none. Add `{ '**': '404' }` to the list, and in the resolver return `undefined` for the slug `404`
  before it fetches. The build then writes `404/index.html` with what your app shows for a missing page. Have your host answer with that
  file: many look for `404.html`, so copy it there after the build.
- **Rebuild on publish:** in Localess, in your space's Developers → Webhooks, add a webhook with your host's build hook as its URL and the
  events `content.published`, `content.unpublished` and `translation.published`. `content.changed` also tells you of a deleted or moved
  page, but comes with every saved draft too.
- The build fetches published content, with a Preview token too: only `version: 'draft'` puts drafts into the HTML.
- The site is still a live Angular app after it loads, so the Visual Editor works on it, and a click on a `routerLink` reads the next page's
  prerendered file.

## SPA: rendered in the browser

An app made without SSR has no `app.config.server.ts`. The browser fetches, so `provideLocalessClient()` goes in `app.config.ts`, with a
**Public token**, which every visitor can read:

```typescript
// src/app/app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideLocaless, provideLocalessClient, withLocalessComponents } from '@localess/angular';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { PageComponent } from './localess/page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideLocaless(
      {
        origin: 'https://cms.example.com',
        spaceId: 'YOUR_SPACE_ID',
        enableSync: environment.preview, // true on the deployment editors use: visual-editor.md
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
// src/app/app.routes.ts
import { inject } from '@angular/core';
import type { ResolveFn, Routes } from '@angular/router';
import { LocalessApiError, LocalessContentService, type Content } from '@localess/angular';
import type { Page } from '../../.localess/localess';
import { SlugComponent } from './slug.component';

export type PageState = { kind: 'content'; content: Content<Page> } | { kind: 'not-found' } | { kind: 'error' };

const pageResolver: ResolveFn<PageState> = async route => {
  const contentService = inject(LocalessContentService);
  const slug = route.url.map(segment => segment.path).join('/') || 'home';
  try {
    return { kind: 'content', content: await contentService.contentBySlug<Page>(slug, { resolveLink: true }) };
  } catch (error) {
    return { kind: error instanceof LocalessApiError && error.status === 404 ? 'not-found' : 'error' };
  }
};

export const routes: Routes = [{ path: '**', component: SlugComponent, resolve: { page: pageResolver } }];
```

```typescript
// src/app/slug.component.ts
import { Component, input } from '@angular/core';
import { LocalessDocument } from '@localess/angular';
import type { PageState } from './app.routes';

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
export class SlugComponent {
  readonly page = input.required<PageState>();
}
```

A Public token reads published content only. In the Visual Editor the page therefore starts from the published content, and shows the draft
a moment later, when the editor sends its current state. A document that was never published stays a missing page. For a site that only
editors can open: [setup.md](setup.md#a-preview-token-in-the-browser).
