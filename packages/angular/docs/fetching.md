# Fetching content

## `LocalessContentService`

Fetch documents and links with `LocalessContentService`. It fetches with the client of `provideLocalessClient()` (`docs/setup.md`); without
one, every method rejects with an error that says where to add it. Each method returns a `Promise`, so call it where `await` works: a route
resolver, an event handler, or Angular's `resource()` when a component should fetch again as its inputs change.

```typescript
// app.routes.ts
import { inject } from '@angular/core';
import { ResolveFn, Routes } from '@angular/router';
import { Content, LocalessApiError, LocalessContentService } from '@localess/angular';
import type { Page } from '../.localess/localess';
import { SlugComponent } from './slug/slug.component';

const contentResolver: ResolveFn<Content<Page> | undefined> = async route => {
  const slug = route.url.map(segment => segment.path).join('/') || 'home';
  try {
    return await inject(LocalessContentService).contentBySlug<Page>(slug, { locale: 'en', resolveLink: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) return undefined; // render your 404
    throw error;
  }
};

export const routes: Routes = [{ path: '**', component: SlugComponent, resolve: { content: contentResolver } }];
```

With `withComponentInputBinding()` in `provideRouter()`, the resolved value arrives as the component's `content` input, ready for
`<ll-document>` (`docs/components.md`).

| Method                            | Returns                                                          |
| --------------------------------- | ---------------------------------------------------------------- |
| `contentBySlug<T>(slug, params?)` | `Promise<Content<T>>`: one document by its full slug             |
| `contentById<T>(id, params?)`     | `Promise<Content<T>>`: one document by its id                    |
| `links(params?)`                  | `Promise<Links>`: the space's documents and folders, keyed by id |

### Server to browser: `TransferState`

In an SSR app, what a method fetches on the server is written to Angular's `TransferState`. When the browser runs the same call while
hydrating, it reads that value once instead of fetching. The same call means the same method with the same arguments: a slug read in two
locales, or with and without `resolveLink`, is two values. After that, including on every client-side navigation, the browser fetches with
the token `provideLocalessClient()` has in `app.config.ts`. A client-side rendered app always fetches in the browser.

### Slugs and missing pages

The slug is the document's full slug, folders included, with no locale prefix and **no leading or trailing `/`**: a slug with an empty, `.`
or `..` segment (`/home`, `blog/`, `a//b`) rejects with a `LocalessApiError` of status `404` without a request. Build it from the route's
segments, as above.

A document that does not exist, or has no published version when you read published content, rejects with `LocalessApiError` and
`status === 404`. Show your 404 page for it and rethrow every other error: a `401` or `403` is a token problem, and `LocalessNetworkError`
means the API could not be reached.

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
has no maps of its own. A deleted target is left out of its map without an error. Reading the maps: `docs/content-helpers.md`.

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
and `signal`. Like content, the translations the server fetched reach the browser through `TransferState`, keyed by the locale and the
params: hydration reads them once instead of fetching, and later calls fetch.

```typescript
const translations = await inject(LocalessTranslationService).fetch('en');
```

## The client itself: `LocalessClientService`

`LocalessClientService` wraps the `localessClient()` that `provideLocalessClient()` configures: `getContentBySlug`, `getContentById`,
`getLinks`, `getTranslations`, `assetLink`, `assetOriginalLink` and `assetDownloadLink`, with no `TransferState`. Prefer
`LocalessContentService`, so the browser does not fetch what the server already did.

Outside Angular, in a Node build script with no injector, create a client with `localessClient` from `@localess/client`
(`docs/rendering-modes.md`). `@localess/angular` re-exports everything `@localess/client` exports, including `LocalessApiError`,
`LocalessNetworkError` and the fetch parameter types.
