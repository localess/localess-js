# Fetching content

## `LocalessContentService`

Fetch documents and links with `LocalessContentService`. The server fetches with the client of `provideLocalessClient()` (`docs/setup.md`),
and the browser takes over its values, so it needs no token. Each method returns a `Promise`, so call it where `await` works: a route
resolver, an event handler, or Angular's `resource()` when a component should fetch again as its inputs change.

The resolver of a page rendered on a server or prerendered, with the Angular CLI. AnalogJS and an SPA need another one:
[analog.md](analog.md), [angular-cli.md](angular-cli.md#spa-rendered-in-the-browser).

```typescript
// app.routes.ts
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
    return await contentService.contentBySlug<Page>(slug, { locale: 'en', resolveLink: true });
  } catch (error) {
    const missing = error instanceof LocalessApiError && error.status === 404;
    if (!missing && !response) throw error; // in the browser, and in a prerender, whose build it stops
    if (response) response.status = missing ? 404 : 500;
    return undefined; // render your 404 or error page
  }
};

export const routes: Routes = [{ path: '**', component: SlugComponent, resolve: { content: contentResolver } }];
```

With `withComponentInputBinding()` in `provideRouter()`, the resolved value arrives as the component's `content` input, ready for
`<ll-document>` (`docs/components.md`).

On the server, the client caches responses (`cacheTTL`). Never change what a fetch returns: the cache gives every request the same object,
so the next visitor would see the change. Copy it first, with `structuredClone()`.

**Browsers and CDNs cache too.** In an SPA, or with a CDN in front of Localess, a publish takes up to a minute more to show: Localess lets
them keep which version is current for 60 seconds, or for the token's Cache TTL (Settings → Access Tokens; `0` turns it off). A linked or
referenced document or an asset that changed shows as soon as that too; before Localess 5.3.0 it could stay old there for up to 7 days,
until the page's own document was published again. A server that fetches from Localess directly sees none of this.

| Method                            | Returns                                                          |
| --------------------------------- | ---------------------------------------------------------------- |
| `contentBySlug<T>(slug, params?)` | `Promise<Content<T>>`: one document by its full slug             |
| `contentById<T>(id, params?)`     | `Promise<Content<T>>`: one document by its id                    |
| `links(params?)`                  | `Promise<Links>`: the space's documents and folders, keyed by id |

### From the server to the browser

In an app with server rendering, on request or at build time, only the server fetches from Localess. It writes what it fetched for a page
into that page's HTML, with Angular's `TransferState`. The browser reads it from there:

- **On the first page**, while hydrating: each value once, without a request.
- **After a click on a `routerLink`**, the resolver runs in the browser. It requests the next page from your site, as a full page load
  would, and takes the values from its HTML. The app stays loaded and renders the page itself. One request serves every value of that page.

So the browser needs no token, and an SSR page that shows drafts keeps showing them after a click. For this to work, **the server has to
make the same call while it renders the page**: the same method with the same arguments. A slug read in two locales, or with and without
`resolveLink`, is two values. A resolver, or a component on the page, makes the same call on both sides by itself. A call the server did not
make rejects with an error that names it.

| The browser requests the next page, and | The method                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------ |
| the page holds the value                | resolves with it, whatever the page's status                                         |
| the page answers `404`                  | rejects with a `LocalessApiError` of status `404`, as for a missing document         |
| the page answers another error          | rejects with a `LocalessApiError` of that status                                     |
| the site cannot be reached              | rejects with a `LocalessNetworkError`                                                |
| the page does not hold the value        | rejects with an `Error`: the server did not make the same call, or did not render it |

Answer `404` for a missing page, as below, so the browser can tell it from an outage. To load a page in full when its request fails, use
Angular's `withNavigationErrorHandler()`:

```typescript
provideRouter(
  routes,
  withComponentInputBinding(),
  withNavigationErrorHandler(error => {
    if (isPlatformBrowser(inject(PLATFORM_ID)) && inject(Router).navigated) inject(DOCUMENT).location.assign(error.url);
  })
);
```

**In a browser-only app (SPA)**, the client is in `app.config.ts`, and the browser fetches from Localess itself. An app with SSR or SSG
never has a client there. So render each route that shows content on the server, or prerender it: with `RenderMode.Client` no page holds the
content, and the browser has no token to fetch it. For what a visitor asks for later, see
[setup.md](setup.md#something-a-visitor-asks-for-later-with-ssr-or-ssg).

### Slugs and missing pages

The slug is the document's full slug, folders included, with no locale prefix and **no leading or trailing `/`**: a slug with an empty, `.`
or `..` segment (`/home`, `blog/`, `a//b`) rejects with a `LocalessApiError` of status `404` without a request. Build it from the route's
segments, as above.

A document that does not exist, or has no published version when you read published content, rejects with `LocalessApiError` and
`status === 404`. Every other error is a failure, not a missing page: a `401` or `403` is a token problem, and `LocalessNetworkError` means
the API could not be reached. The client prints each failed request, to the server's log or, in a browser-only app, the browser's console: a
missing document as one line, anything else as a box with the cause and a hint.

With server rendering, the page has to answer `404` too, as the resolver above does: without it the page answers `200`, and a click on a
`routerLink` to it fails, because the browser finds neither the content nor a `404`. Call `inject(RESPONSE_INIT)` before the first `await`:
after one, as inside `catch`, `inject()` throws, and visitors get the server's bare "Cannot GET" text instead of your 404 page. AnalogJS has
no `RESPONSE_INIT`: see [analog.md](analog.md#ssr-pages-rendered-on-a-server).

**Answer `500` for every other error**, as the resolver does. If it throws on the server instead, the CLI's `server.ts` answers `404` with
that same bare text: during an outage, search engines would take every page for deleted.

### The locale in the URL

A locale the space does not have is not an error: Localess serves the default locale, so `/xx/about` would show a real page. Check the first
segment against your own list, and treat any other as a missing page (the client does not list a space's locales). In the resolver above:

```typescript
const LOCALES = ['en', 'de'];

const [locale, ...rest] = route.url.map(segment => segment.path);
if (!LOCALES.includes(locale)) {
  if (response) response.status = 404;
  return undefined;
}
const slug = rest.join('/') || 'home';
```

Then pass `{ locale }`. `/` has no locale, so send it to one: `{ path: '', redirectTo: 'en', pathMatch: 'full' }` in `routes`, before the
wildcard. The server answers it with a `302`. Links need the prefix too:
[content-helpers.md](content-helpers.md#with-the-locale-in-the-url).

### `ContentFetchParams`

| Parameter          | Type                     | What it does                                                             |
| ------------------ | ------------------------ | ------------------------------------------------------------------------ |
| `locale`           | `string`                 | Locale code to read, such as `'en'`; default: the space's default locale |
| `version`          | `'draft' \| 'published'` | This call only; drafts need a Preview token                              |
| `resolveLink`      | `boolean`                | Fill `content.links`, for `findLink` and `llLink`                        |
| `resolveReference` | `boolean`                | Fill `content.references` with the referenced documents, one level deep  |
| `resolveAsset`     | `boolean`                | Fill `content.assets` with metadata (`alt`, `width`, `height`, …)        |
| `fetchInit`        | `LocalessFetchInit`      | `fetch` options for this call                                            |
| `signal`           | `AbortSignal`            | Cancels the call                                                         |

`content.locale` is the locale actually served, after any fallback. Resolution is all or nothing and one level deep: a referenced document
has no maps of its own. A deleted target, or an unpublished one when you read published content, is left out of its map without an error.
Reading the maps: `docs/content-helpers.md`.

### `LinksFetchParams`

| Parameter             | Type                     | What it does                                                                                      |
| --------------------- | ------------------------ | ------------------------------------------------------------------------------------------------- |
| `kind`                | `'document' \| 'folder'` | Only documents, or only folders; default both                                                     |
| `parentSlug`          | `string`                 | Only entries under this slug                                                                      |
| `excludeChildren`     | `boolean`                | With `parentSlug`: only its direct children, not deeper levels                                    |
| `version`             | `'draft' \| 'published'` | The published list holds published documents only; the draft list holds all, with a Preview token |
| `fetchInit`, `signal` |                          | As above                                                                                          |

## Translations: `LocalessTranslationService`

`fetch(locale, params?)` returns `Promise<Translations>`, a flat map of key to text. `TranslationFetchParams` takes `version`, `fetchInit`
and `signal`. Like content, the browser takes the translations the server fetched for the page, by the locale and the params.

```typescript
const translations = await inject(LocalessTranslationService).fetch('en');
```

## The client itself: `LocalessClientService`

`LocalessClientService` wraps the `localessClient()` that `provideLocalessClient()` configures: `getContentBySlug`, `getContentById`,
`getLinks`, `getTranslations`, `assetLink`, `assetOriginalLink` and `assetDownloadLink`. It always fetches from Localess, and hands nothing
to the browser, where it rejects without a client. Prefer `LocalessContentService`.

Outside Angular, in a Node build script with no injector, create a client with `localessClient` from `@localess/client`
([analog.md](analog.md#ssg-prerendered-pages)). `@localess/angular` re-exports everything `@localess/client` exports, including
`LocalessApiError`, `LocalessNetworkError` and the fetch parameter types.
