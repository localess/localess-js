# Rendering modes: SSR, static sites, AnalogJS

The same `provideLocaless()` and `provideLocalessClient()` work in every Angular rendering mode. What changes is where the content is
fetched, and so which token each configuration may hold.

| Mode                    | Built with                          | Fetches on                                      | `app.config.server.ts`                                                 |
| ----------------------- | ----------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------- |
| Client-side rendering   | Angular CLI                         | the browser only                                | none: Public token only                                                |
| SSR                     | Angular CLI, `outputMode: "server"` | the server for the first page, then the browser | a Preview token allowed                                                |
| Static (prerendered)    | Angular CLI, `outputMode: "static"` | the build for each page, then the browser       | Public token: drafts fetched with a Preview token would be in the HTML |
| AnalogJS, SSR or static | Vite and Nitro                      | as above                                        | as above                                                               |

In every mode the browser fetches on client-side navigation, with the Public token `provideLocalessClient()` has in `app.config.ts`
(`docs/setup.md`). On a deployment that shows drafts, load the next page from the server instead: "After a click" in
`docs/visual-editor.md`.

## SSR

Call `provideLocalessClient()` in `app.config.ts` with a Public token. Call it in `app.config.server.ts` too when the server needs another
token, where a Preview token may go (`docs/setup.md`). Content a route resolver fetches on the server reaches the browser through
`TransferState`, so hydration makes no second request (`docs/fetching.md`).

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
    fallback: PrerenderFallback.Client,
    async getPrerenderParams() {
      const links = await inject(LocalessContentService).links({ kind: 'document' });
      return Object.values(links).map(link => ({ '**': link.fullSlug }));
    },
  },
];
```

- Add one entry per locale when your routes carry a locale prefix.
- `PrerenderFallback.Client` renders a document published after the build in the browser, from `index.csr.html`, instead of a 404.
- Keep `"server": "src/main.server.ts"` in `angular.json`: it drives prerendering. Remove `ssr.entry`.
- The site is still a live Angular app after it loads, so the Visual Editor works on it, and the browser fetches with the Public token on
  navigation.

## AnalogJS

`@localess/angular` works under AnalogJS, which builds with Vite and Nitro instead of the Angular CLI. Two things differ from a CLI app:

- **Bundle the package for the server.** Add it to `ssr.noExternal` in `vite.config.ts`, so Vite bundles its FESM2022 build instead of
  loading it as an external module:

  ```typescript
  export default defineConfig({
    ssr: { noExternal: ['@localess/angular'] },
    plugins: [analog()],
  });
  ```

- **A catch-all page reads the URL from the router state.** In `[...slug].page.ts`, the resolver's `ActivatedRouteSnapshot` has empty `url`
  and `params`; take the segments from the second argument, the `RouterStateSnapshot`:

  ```typescript
  const contentResolver: ResolveFn<Content | undefined> = async (_route, state) => {
    const slug = state.url.split(/[?#]/)[0].split('/').filter(Boolean).join('/') || 'home';
    return inject(LocalessContentService).contentBySlug(slug);
  };

  export const routeMeta: RouteMeta = { resolve: { content: contentResolver } };
  ```

  Handle a missing page as in `docs/fetching.md`.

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

const client = localessClient({ origin: 'https://my-localess.web.app', spaceId: 'YOUR_SPACE_ID', token: 'YOUR_PUBLIC_TOKEN' });

export default defineConfig({
  ssr: { noExternal: ['@localess/angular'] },
  plugins: [
    analog({
      static: true,
      prerender: {
        routes: async () => {
          const links = await client.getLinks({ kind: 'document' });
          return Object.values(links).map(link => `/${link.fullSlug}`);
        },
      },
    }),
    angular(),
    nitro(),
  ],
});
```

This is Analog 3, where `angular()` and `nitro()` are plugins of their own: add `@analogjs/vite-plugin-angular` and
`@analogjs/vite-plugin-nitro` to your `devDependencies`. On Analog 2, `analog()` alone covers all three.
