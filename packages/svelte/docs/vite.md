# Plain Svelte with Vite

For an app without SvelteKit. It is an SPA: the browser renders every page and fetches the content, so its token is a **Public** one, which
is in the JavaScript every visitor downloads. `localessClient()` throws for a Preview token there.

| Mode | How                                                                                   | Who fetches, and when    | The token                              |
| ---- | ------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------- |
| SSR  | [SvelteKit](sveltekit.md#ssr-pages-rendered-on-a-server)                              | the server, on a request | on the server only                     |
| SSG  | [SvelteKit](sveltekit.md#ssg-prerendered-pages)                                       | the build                | in the build only                      |
| SPA  | a plain `vite build`, below, or [SvelteKit](sveltekit.md#spa-rendered-in-the-browser) | the browser              | in the browser, so only a Public token |

## SPA: rendered in the browser

The Vite plugin registers the components of a folder and calls `defineLocaless()`. It takes no token.

```typescript
// vite.config.ts
import { localess } from '@localess/svelte/vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Vite does not put .env values into process.env while it loads this file.
  const env = loadEnv(mode, '.');
  return {
    plugins: [
      localess({
        origin: env.VITE_LOCALESS_ORIGIN,
        spaceId: env.VITE_LOCALESS_SPACE_ID,
        enableSync: env.VITE_LOCALESS_PREVIEW === 'true', // only on the deployment editors use
        componentsDir: 'src/components/localess', // hero-banner.svelte serves the schema HeroBanner
      }),
      svelte(),
    ],
  };
});
```

```typescript
// src/main.ts
import 'virtual:localess'; // before mount()
import { mount } from 'svelte';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });
```

```typescript
// src/env.d.ts
/// <reference types="vite/client" />
/// <reference types="@localess/svelte/vite/virtual-modules" />
```

```typescript
// src/localess.ts
import { localessClient } from '@localess/svelte';

export const client = localessClient({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN, // a Public token
});
```

The page fetches again when the slug changes. With `{#await}` it tells a missing document from an outage:

```svelte
<!-- src/CmsPage.svelte -->
<script lang="ts">
  import { LocalessApiError, LocalessDocument } from '@localess/svelte';
  import type { Page } from '../.localess/localess';
  import { client } from './localess';

  let { slug, locale }: { slug: string; locale: string } = $props();
  const content = $derived(client.getContentBySlug<Page>(slug, { locale, resolveLink: true }));
</script>

{#await content then document}
  <LocalessDocument {document} />
{:catch err}
  {#if err instanceof LocalessApiError && err.status === 404}
    <h1>404: there is no page here</h1>
  {:else}
    <p role="alert">The content could not be loaded. Try again later.</p>
  {/if}
{/await}
```

Svelte has no router of its own. Without one, take the slug from the address, and every link loads the page again:

```svelte
<!-- src/App.svelte -->
<script lang="ts">
  import CmsPage from './CmsPage.svelte';

  const LOCALES = ['en', 'de']; // your space's locales: the client does not list them
  const [first, ...rest] = decodeURIComponent(location.pathname).split('/').filter(Boolean);
  const locale = first ?? 'en';
</script>

{#if LOCALES.includes(locale)}
  <CmsPage {locale} slug={rest.join('/') || 'home'} />
{:else}
  <h1>404: there is no page here</h1>
{/if}
```

With a router, pass its parameters to `CmsPage` instead. An app whose pages are all read by slug can do with a small one of its own, about
50 lines in the [`svelte-spa` playground](https://github.com/localess/localess-js/blob/main/playgrounds/svelte-spa/src/router.svelte.ts): a
`$state` path, and one `click` handler on the document, which catches the links of a rich text too. The host must answer every path it has
no file for with `index.html`.

A Public token reads published content only. What that means for the page an editor opens: [visual-editor.md](visual-editor.md#drafts).
