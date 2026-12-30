# Fetching content: slugs, locales and parameters

`@localess/svelte` renders content; your app fetches it, with the client of `@localess/client`, re-exported here as `localessClient`. Where
to create it and where to call it depends on how your app renders. Complete examples: [sveltekit.md](sveltekit.md) (SSR, SSG, SPA) and
[vite.md](vite.md) (plain Svelte). This page is about what they share.

## Slugs, locales and missing pages

- **The slug** is the document's full slug, folders included, with no locale prefix and **no leading or trailing `/`**: a slug with an
  empty, `.` or `..` segment (`/home`, `blog/`, `a//b`) throws a `LocalessApiError` of status `404` without a request. `params.slug` of a
  `[...slug]` route is already in that form; use a default such as `'home'` for the root.
- **The locale:** pass `locale`; `content.locale` is the locale actually served, after any fallback. `LocalessDocument` passes it to every
  block. One the space does not have is not an error: Localess serves the default locale, so `/xx/about` would show a real page. With the
  locale in the URL, check it against your own list (the client does not list a space's locales):

  ```typescript
  // src/routes/[locale]/[...slug]/+page.server.ts
  const LOCALES = ['en', 'de'];

  export const load: PageServerLoad = async ({ params }) => {
    if (!LOCALES.includes(params.locale)) error(404, 'No such locale');
    // then fetch as in docs/sveltekit.md, with { locale: params.locale }
  };
  ```

- **A missing page** throws `LocalessApiError` with `status === 404`. Call SvelteKit's `error(404)` for it, and rethrow every other error: a
  `401` or `403` is a token problem, and a `LocalessNetworkError` means the API could not be reached. The client prints each failed request,
  to the server's log or, in an SPA, the browser's console: a missing document as one line, anything else as a box with the cause and a
  hint.
- **Navigation:** `client.getLinks({ kind: 'document' })` returns a map of id to `{ name, fullSlug, parentSlug, … }`. `name` is the
  document's name in Localess, the same in every locale, and the map has no order you can rely on: sort it, and take a translated label from
  the document or from `getTranslations`.
- **Caching:** the client keeps each response for `cacheTTL` seconds (300 by default); `false` turns that off, for a preview deployment.
  Each response has its own clock, and a `404` is not kept: a page published now answers at its address at once, while a menu from
  `getLinks` lists it only when that response expires.

  **Browsers and CDNs cache too.** In an SPA, or with a CDN in front of Localess, a publish takes up to a minute more to show: Localess lets
  them keep which version is current for 60 seconds, or for the token's Cache TTL (Settings → Access Tokens; `0` turns it off). A linked or
  referenced document or an asset that changed shows as soon as that too; before Localess 5.3.0 it could stay old there for up to 7 days,
  until the page's own document was published again. A server that fetches from Localess directly sees none of this.

| Parameter of `getContentBySlug` / `getContentById` | What it does                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| `locale`                                           | Locale code to read, such as `'en'`; default: the space's default locale |
| `version`                                          | `'draft'` or `'published'`, this call only; drafts need a Preview token  |
| `resolveLink`                                      | Fill `content.links`, for `findLink`                                     |
| `resolveReference`                                 | Fill `content.references` with the referenced documents, one level deep  |
| `resolveAsset`                                     | Fill `content.assets` with metadata (`alt`, `width`, `height`, …)        |

The client also has `getLinks(params?)` and `getTranslations(locale, params?)`. Every option and method is documented in
`@localess/client`'s own docs, which ship in that package.
