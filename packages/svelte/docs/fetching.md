# Fetching content

`@localess/svelte` renders content; your app fetches it, with the client of `@localess/client`, re-exported here as `localessClient`.

## On the server: SvelteKit

Fetch in a `load` function of `+page.server.ts`. It runs on the server for the first request and for every client-side navigation after it
(SvelteKit fetches its result), so the token never reaches the browser and may be a Preview token.

Create the client once, in a server-only module, so its response cache is shared between requests ([setup.md](setup.md) declares the
variables, and shows the options of a preview deployment):

```typescript
// src/lib/server/localess.ts
import { localessClient } from '@localess/svelte';
import { LOCALESS_API_TOKEN } from '$app/env/private';
import { LOCALESS_ORIGIN, LOCALESS_SPACE_ID } from '$app/env/public';

export const client = localessClient({
  origin: LOCALESS_ORIGIN,
  spaceId: LOCALESS_SPACE_ID,
  token: LOCALESS_API_TOKEN,
});
```

```typescript
// src/routes/[...slug]/+page.server.ts
import { LocalessApiError } from '@localess/svelte';
import { error } from '@sveltejs/kit';
import { client } from '#lib/server/localess.js';
import type { Page } from '../../../.localess/localess';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
  const slug = params.slug || 'home';
  try {
    return { content: await client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true }) };
  } catch (err) {
    if (err instanceof LocalessApiError && err.status === 404) error(404, `No content for "${slug}"`);
    throw err;
  }
};
```

```svelte
<!-- src/routes/[...slug]/+page.svelte -->
<script lang="ts">
  import { LocalessDocument } from '@localess/svelte';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<LocalessDocument document={data.content} />
```

SvelteKit serializes `data` into the page, so the browser renders the same content without fetching. The root layout still calls
`defineLocaless()` (`docs/setup.md`): it holds the component registry.

### Prerendering

For a static site, SvelteKit prerenders the pages it reaches through links. List every document with `entries`, so pages no link points to
are built too, and `/` itself, which SvelteKit does not add for a `[...slug]` route:

```typescript
// src/routes/[...slug]/+page.server.ts
import type { EntryGenerator } from './$types';

export const prerender = true;

export const entries: EntryGenerator = async () => {
  const links = await client.getLinks({ kind: 'document' });
  return [{ slug: '' }, ...Object.values(links).map(link => ({ slug: link.fullSlug }))]; // { slug: '' } is `/`
};
```

Keep `/home` in the list, next to `/`: `findLink` returns it for a link to the home document. With the locale in the URL, list every page
once per locale, and each locale's own home page: `de`, `de/home`, `de/blog/a`. The client does not list a space's locales: keep that list
in your app.

**Turn link crawling off.** By default SvelteKit also follows every link on the pages, and one that answers `404` fails the build. Editors
can cause that: `findLink` returns `/not-found` for a document that was deleted or is not published, and a folder has a path but no page.
`entries` lists every document already, and SvelteKit adds the routes without parameters itself:

```typescript
// vite.config.ts; on SvelteKit 2, `kit.prerender.crawl` in svelte.config.js
sveltekit({ adapter: adapter(), prerender: { crawl: false } });
```

The token is read by the build only, and is in no file of the site.

**Live editing works on a static site too:** the browser applies the edits, with no server. Build the site twice, with the variables of
[setup.md](setup.md#the-environment-variables):

- **The public site:** without `LOCALESS_PREVIEW`, so with published content and no sync. Its pages hold what the build fetched, so never
  build it with `version: 'draft'`.
- **A preview site for editors**, which the Visual Editor opens: build it with `LOCALESS_PREVIEW=true` and a Preview token, for drafts and
  sync. Anyone who can open it can read those drafts, so do not make it public.

A static site is fixed at build time: outside the editor, the preview shows the drafts of its last build, and a document created since then
has no page. Rebuild it when content changes, or run the preview deployment on a server instead.

## In the browser

In an app with no server, create the client in the browser, with a Public token: it is in the JavaScript every visitor downloads. In
SvelteKit, turn server rendering off with `export const ssr = false;` in `src/routes/+layout.ts`, and declare the token in `src/env.ts`
(`docs/setup.md`) as `LOCALESS_PUBLIC_TOKEN: { public: true }`.

```typescript
// src/lib/localess.ts
import { localessClient } from '@localess/svelte';
import { LOCALESS_ORIGIN, LOCALESS_PUBLIC_TOKEN, LOCALESS_SPACE_ID } from '$app/env/public';

export const client = localessClient({ origin: LOCALESS_ORIGIN, spaceId: LOCALESS_SPACE_ID, token: LOCALESS_PUBLIC_TOKEN });
```

Fetch in the component and render the promise with `{#await}`:

```svelte
<script lang="ts">
  import { LocalessApiError, LocalessDocument } from '@localess/svelte';
  import { client } from '#lib/localess.js';
  import type { Page } from '../.localess/localess';

  let { slug }: { slug: string } = $props();
  const content = $derived(client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true }));
</script>

{#await content then content}
  <LocalessDocument document={content} />
{:catch err}
  <p>{err instanceof LocalessApiError && err.status === 404 ? 'Not found' : 'The content could not be loaded'}</p>
{/await}
```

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
    // then fetch as above, with { locale: params.locale }
  };
  ```

- **A missing page** throws `LocalessApiError` with `status === 404`. Call SvelteKit's `error(404)` for it, and rethrow every other error: a
  `401` or `403` is a token problem, and a `LocalessNetworkError` means the API could not be reached.

| Parameter of `getContentBySlug` / `getContentById` | What it does                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| `locale`                                           | Locale code to read, such as `'en'`; default: the space's default locale |
| `version`                                          | `'draft'` or `'published'`, this call only; drafts need a Preview token  |
| `resolveLink`                                      | Fill `content.links`, for `findLink`                                     |
| `resolveReference`                                 | Fill `content.references` with the referenced documents, one level deep  |
| `resolveAsset`                                     | Fill `content.assets` with metadata (`alt`, `width`, `height`, …)        |

The client also has `getLinks(params?)` and `getTranslations(locale, params?)`. Every option and method is documented in
`@localess/client`'s own docs, which ship in that package.
