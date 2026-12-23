# Fetching content

`@localess/svelte` renders content; your app fetches it, with the client of `@localess/client`, re-exported here as `localessClient`.

## On the server: SvelteKit

Fetch in a `load` function of `+page.server.ts`. It runs on the server for the first request and for every client-side navigation after it
(SvelteKit fetches its result), so the token never reaches the browser and may be a Preview token.

Create the client once, in a server-only module, so its response cache is shared between requests:

```typescript
// src/lib/server/localess.ts
import { localessClient } from '@localess/svelte';
import { LOCALESS_API_TOKEN } from '$env/static/private';
import { PUBLIC_LOCALESS_ORIGIN, PUBLIC_LOCALESS_SPACE_ID } from '$env/static/public';

export const localess = localessClient({
  origin: PUBLIC_LOCALESS_ORIGIN,
  spaceId: PUBLIC_LOCALESS_SPACE_ID,
  token: LOCALESS_API_TOKEN,
});
```

```typescript
// src/routes/[...slug]/+page.server.ts
import { LocalessApiError } from '@localess/svelte';
import { error } from '@sveltejs/kit';
import { localess } from '#lib/server/localess.js';
import type { Page } from '../../../.localess/localess';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
  const slug = params.slug || 'home';
  try {
    return { content: await localess.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true }) };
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
are built too:

```typescript
// src/routes/[...slug]/+page.server.ts
import type { EntryGenerator } from './$types';

export const prerender = true;

export const entries: EntryGenerator = async () => {
  const links = await localess.getLinks({ kind: 'document' });
  return Object.values(links).map(link => ({ slug: link.fullSlug }));
};
```

The HTML holds what the build fetched: use a Public token, or drafts end up in a public site.

## In the browser: `getLocaless()`

In an app with no server, fetch with the client `defineLocaless()` created. `getLocaless()` reads it from context, so call it while the
component initializes, and render the promise with `{#await}`:

```svelte
<script lang="ts">
  import { getLocaless, LocalessDocument } from '@localess/svelte';
  import type { Page } from '../.localess/localess';

  let { slug }: { slug: string } = $props();
  const client = getLocaless();
  const content = $derived(client.getContentBySlug<Page>(slug, { locale: 'en', resolveLink: true }));
</script>

{#await content then content}
  <LocalessDocument document={content} />
{:catch err}
  <p>Not found</p>
{/await}
```

This uses the Public token of the layout, which reads published content only.

## Slugs, locales and missing pages

- **The slug** is the document's full slug, folders included, with no locale prefix and **no leading or trailing `/`**: a slug with an
  empty, `.` or `..` segment (`/home`, `blog/`, `a//b`) throws a `LocalessApiError` of status `404` without a request. `params.slug` of a
  `[...slug]` route is already in that form; use a default such as `'home'` for the root.
- **The locale:** pass `locale`; `content.locale` is the locale actually served, after any fallback. `LocalessDocument` passes it to every
  block.
- **A missing page** throws `LocalessApiError` with `status === 404`. Call SvelteKit's `error(404)` for it, and rethrow every other error: a
  `401` or `403` is a token problem, and an error with no `status` means the API could not be reached.

| Parameter of `getContentBySlug` / `getContentById` | What it does                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| `locale`                                           | Locale code to read, such as `'en'`; default: the space's default locale |
| `version`                                          | `'draft'` or `'published'`, this call only; drafts need a Preview token  |
| `resolveLink`                                      | Fill `content.links`, for `findLink`                                     |
| `resolveReference`                                 | Fill `content.references` with the referenced documents, one level deep  |
| `resolveAsset`                                     | Fill `content.assets` with metadata (`alt`, `width`, `height`, …)        |

The client also has `getLinks(params?)` and `getTranslations(locale, params?)`. Every option and method is documented in
`@localess/client`'s own docs, which ship in that package.
