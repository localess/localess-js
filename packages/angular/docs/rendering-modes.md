# Rendering modes: SSR, static sites, AnalogJS

`provideLocaless()` works in every Angular rendering mode, in `app.config.ts`. What changes is where the content is fetched, and so where
`provideLocalessClient()` and its token go.

| Mode                    | Built with                          | Fetches on  | `provideLocalessClient()` in             |
| ----------------------- | ----------------------------------- | ----------- | ---------------------------------------- |
| SSR                     | Angular CLI, `outputMode: "server"` | the server  | `app.config.server.ts`                   |
| Static (prerendered)    | Angular CLI, `outputMode: "static"` | the build   | `app.config.server.ts`                   |
| AnalogJS, SSR or static | Vite and Nitro                      | as above    | `app.config.server.ts`                   |
| Browser-only (SPA)      | Angular CLI, without `ssr`          | the browser | `app.config.ts`, with a **Public token** |

Only a browser-only app has a token in the browser. In the others, the browser reads the next page's content from the next page itself:
"From the server to the browser" in `docs/fetching.md`.

## SSR

Call `provideLocalessClient()` in `app.config.server.ts` (`docs/setup.md`). Content a route resolver fetches on the server reaches the
browser with the page, so hydration makes no second request, and a click on a `routerLink` requests the next page from your server. Every
page view is therefore one page rendered on the server: `cacheTTL` keeps most of them from reaching Localess.

## Static sites: prerendering

With `outputMode: "static"` there is no server at request time: each URL needs its own HTML file, built from a list of routes.
`getPrerenderParams()` runs in Angular's injector, so it can ask `LocalessContentService` for the space's documents:

```typescript
// app.routes.server.ts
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
- With the locale in the URL, list every page once per locale, and each locale's own home page: `de`, `de/home`, `de/blog/a`. The client
  does not list a space's locales: keep that list in your app.
- `PrerenderFallback.None` makes a page the build did not write a 404. Have your host answer `404` for it, not the home page with `200`: the
  browser would look for the page's content there. A document published after the build needs a new build, as in any static site. With
  `PrerenderFallback.Client` the browser would render it, which takes a client with a Public token in `app.config.ts`.
- Keep `"server": "src/main.server.ts"` in `angular.json`: it drives prerendering. Remove `ssr.entry`.
- The build fetches published content, with a Preview token too: only `version: 'draft'` puts drafts into the HTML.
- The site is still a live Angular app after it loads, so the Visual Editor works on it, and a click on a `routerLink` reads the next page's
  prerendered file.

## AnalogJS

`@localess/angular` works under AnalogJS, which builds with Vite and Nitro instead of the Angular CLI. Four things differ from a CLI app:

- **Bundle the package for the server.** Add it to `ssr.noExternal` in `vite.config.ts`, so Vite bundles its FESM2022 build instead of
  loading it as an external module:

  ```typescript
  export default defineConfig({
    ssr: { noExternal: ['@localess/angular'] },
    plugins: [analog()],
  });
  ```

- **`app.config.server.ts` keeps Analog's own `provideServerRendering()`**, from `@angular/platform-server` and without arguments: an Analog
  app has no `app.routes.server.ts`. Add only the client next to it:

  ```typescript
  providers: [provideServerRendering(), provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! })],
  ```

- **A catch-all page reads the URL from the router state.** In `[...slug].page.ts`, the resolver's `ActivatedRouteSnapshot` has empty `url`
  and `params`; take the segments from the second argument, the `RouterStateSnapshot`:

  ```typescript
  import { inject } from '@angular/core';
  import type { ResolveFn } from '@angular/router';
  import type { RouteMeta } from '@analogjs/router';
  import { injectResponse } from '@analogjs/router/tokens';
  import { Content, LocalessApiError, LocalessContentService } from '@localess/angular';

  const contentResolver: ResolveFn<Content | undefined> = async (_route, state) => {
    const contentService = inject(LocalessContentService);
    const response = injectResponse(); // before the first `await`; null in the browser
    const slug = state.url.split(/[?#]/)[0].split('/').filter(Boolean).join('/') || 'home';
    try {
      return await contentService.contentBySlug(slug, { resolveLink: true });
    } catch (error) {
      const missing = error instanceof LocalessApiError && error.status === 404;
      if (!missing && !response) throw error; // in the browser
      if (response) response.statusCode = missing ? 404 : 500;
      return undefined; // render your 404 or error page
    }
  };

  export const routeMeta: RouteMeta = { resolve: { content: contentResolver } };
  ```

- **The status is set with `injectResponse()`**, as above: AnalogJS does not provide `RESPONSE_INIT`, so with that token a missing page
  would answer `200`. So would every page during an outage, empty, if the resolver threw on the server.

### Static AnalogJS

With `static: true`, Analog lists the routes to prerender in `vite.config.ts`. That runs in plain Node, with no Angular injector, so it uses
a client of its own: `localessClient` from `@localess/client`, a dependency of `@localess/angular`. Add it to your `package.json` to import
it:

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

Keep `failOnError: true`: without it, a page that could not be fetched is only logged, and the build succeeds without that page.

This is Analog 3, where `angular()` and `nitro()` are plugins of their own: add `@analogjs/vite-plugin-angular` and
`@analogjs/vite-plugin-nitro` to your `devDependencies`. On Analog 2, `analog()` alone covers all three.
