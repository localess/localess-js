# Vue with Vite

For a Nuxt app, use `@localess/nuxt`: [nuxt.md](nuxt.md).

| Mode                                   | How                                                        | Who fetches, and when    | The token                              |
| -------------------------------------- | ---------------------------------------------------------- | ------------------------ | -------------------------------------- |
| [SSR](#ssr-pages-rendered-on-a-server) | Nuxt does it for you; by hand, with Vite's `--ssr` build   | the server, on a request | on the server only                     |
| [SSG](#ssg-prerendered-pages)          | Nuxt does it for you; by hand, the same build and a script | the build                | in the build only                      |
| [SPA](#spa-rendered-in-the-browser)    | a plain `vite build`                                       | the browser              | in the browser, so only a Public token |

The examples take types from `@localess/cli` ([setup.md](setup.md#generated-types)).

## Set up rendering, in every mode

The Vite plugin registers the components of a folder and calls `defineLocaless()`, on the server and in the browser. It takes no token.

```typescript
// vite.config.ts
import vue from '@vitejs/plugin-vue';
import { defineConfig, loadEnv } from 'vite';
import { localess } from '@localess/vue/vite';

export default defineConfig(({ mode }) => {
  // Vite does not put .env values into process.env while it loads this file.
  const env = loadEnv(mode, process.cwd());
  return {
    plugins: [
      vue(),
      localess({
        origin: env.VITE_LOCALESS_ORIGIN,
        spaceId: env.VITE_LOCALESS_SPACE_ID,
        enableSync: env.VITE_LOCALESS_PREVIEW === 'true', // only on the deployment editors use
        componentsDir: 'src/components/localess', // hero-banner.vue serves the schema HeroBanner
      }),
    ],
  };
});
```

`import 'virtual:localess'` runs the call: once in `main.ts`, or, with a server, in the server's entry and in the browser's. Its types,
every option, and how files match schemas: [vite-plugin.md](vite-plugin.md). Without the plugin, call `defineLocaless()` in the same places
([setup.md](setup.md#definelocaless)).

## SSR: pages rendered on a server

Nuxt with [`@localess/nuxt`](nuxt.md) is the short way. By hand, on [Vite's SSR guide](https://vite.dev/guide/ssr), the split is this: the
server fetches, renders, and writes the content into the page; the browser reads it from there, so it needs no client and no token.

```typescript
// server/localess.ts: imported only by the server's entry
import { localessClient } from '@localess/vue';

const preview = process.env.LOCALESS_PREVIEW === 'true';

export const client = localessClient({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: process.env.LOCALESS_API_TOKEN!, // a Preview token on the preview deployment, a Public token on production
  version: preview ? 'draft' : undefined,
  cacheTTL: preview ? false : 300,
});
```

Read the token from `process.env`, as above, never from a `VITE_` variable: the server then reads it when it starts, and it is in no build
output. Never import this file from a component or from the browser's entry. Create the client once per server process and reuse it: its
cache belongs to the instance. Never change what a fetch returns: the cache gives every request the same object, so the next visitor would
see the change. Copy it first, with `structuredClone()`.

```typescript
// src/entry-server.ts
import 'virtual:localess';
import { LocalessApiError, type Content } from '@localess/vue';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { Page } from '../.localess/localess';
import { client } from '../server/localess';
import App from './App.vue';

export async function render(path: string): Promise<{ status: number; html: string; state: string }> {
  const slug = path.split('/').filter(Boolean).join('/') || 'home';
  let content: Content<Page> | null = null;
  try {
    content = await client.getContentBySlug<Page>(slug, { resolveLink: true });
  } catch (error) {
    if (!(error instanceof LocalessApiError && error.status === 404)) throw error; // an outage is not a missing page
  }
  return {
    status: content ? 200 : 404,
    html: await renderToString(createSSRApp(App, { content })),
    state: JSON.stringify(content).replace(/</g, '\\u003c'), // editors write the content: it must not close the <script>
  };
}
```

```typescript
// src/entry-client.ts
import 'virtual:localess';
import { createSSRApp } from 'vue';
import App from './App.vue';

const content = JSON.parse(document.getElementById('content')!.textContent!);

createSSRApp(App, { content }).mount('#app');
```

```vue
<!-- src/App.vue -->
<script setup lang="ts">
import { LocalessDocument, type Content } from '@localess/vue';
import type { Page } from '../.localess/localess';

defineProps<{ content: Content<Page> | null }>();
</script>

<template>
  <LocalessDocument v-if="content" :document="content" />
  <h1 v-else>404: there is no page here</h1>
</template>
```

```html
<!-- index.html -->
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
  </head>
  <body>
    <div id="app"><!--app-html--></div>
    <script id="content" type="application/json">
      <!--app-state-->
    </script>
    <script type="module" src="/src/entry-client.ts"></script>
  </body>
</html>
```

```typescript
// server.ts: node server.ts, after the two builds below
import { readFile } from 'node:fs/promises';
import express from 'express';
import { render } from './dist/server/entry-server.js';

const template = await readFile('dist/client/index.html', 'utf8');
const app = express();

app.use(express.static('dist/client', { index: false }));
app.use(async (request, response) => {
  try {
    const { status, html, state } = await render(request.path);
    const page = template.replace('<!--app-html-->', () => html).replace('<!--app-state-->', () => state);
    response.status(status).type('html').send(page);
  } catch (error) {
    console.error(error);
    response.status(500).type('html').send('<h1>The content could not be loaded. Try again later.</h1>');
  }
});

app.listen(3000);
```

```bash
vite build --outDir dist/client
vite build --outDir dist/server --ssr src/entry-server.ts
```

The development half of `server.ts`, with Vite as a middleware, is in Vite's guide.

- **Links are plain `<a>`** here, so each page comes from the server. To navigate in the browser instead, add a route to the server that
  answers a page's content as JSON with the same client, and call it with `fetch()` when the route changes. Do not create a client in the
  browser, and do not import `server/localess.ts` there: either one puts the token in what every visitor downloads.
- **Slugs, the locale in the URL and translations:** [setup.md](setup.md#slugs-locales-and-missing-pages).
- **Live editing works** on the hydrated page, with `VITE_LOCALESS_PREVIEW=true` in the preview deployment's build
  ([visual-editor.md](visual-editor.md)).

## SSG: prerendered pages

Nuxt prerenders with `nuxt generate`. By hand, build as for [SSR](#ssr-pages-rendered-on-a-server), export the list of pages from the
server's entry, and call `render()` for each one in a script instead of in a server:

```typescript
// src/entry-server.ts, below render()
export async function paths(): Promise<string[]> {
  const links = await client.getLinks({ kind: 'document' });
  return ['/', ...Object.values(links).map(link => `/${link.fullSlug}`)];
}
```

```typescript
// prerender.ts: node prerender.ts, after the two builds
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { paths, render } from './dist/server/entry-server.js';

const template = await readFile('dist/client/index.html', 'utf8');

for (const path of await paths()) {
  const { status, html, state } = await render(path);
  if (status !== 200) throw new Error(`${path} answered ${status}`);
  const folder = join('dist/client', path);
  await mkdir(folder, { recursive: true });
  await writeFile(
    join(folder, 'index.html'),
    template.replace('<!--app-html-->', () => html).replace('<!--app-state-->', () => state)
  );
}
```

`dist/client` is then the site, and any static host serves it.

- **List `/` yourself**, as above: `getLinks()` returns documents, so it has `/home` but not `/`. Keep `/home` too: `findLink` returns it
  for a link to the home document.
- **With the locale in the URL**, list every page once per locale, and each locale's own home page: `/de`, `/de/home`, `/de/blog/a`. The
  client does not list a space's locales: keep that list in your app.
- A document published after the build needs a new build. Have the host answer `404` for a page the build did not write.
- **Rebuild on publish:** in Localess, in your space's Developers → Webhooks, add a webhook with your host's build hook as its URL and the
  events `content.published`, `content.unpublished` and `translation.published`. `content.changed` also tells you of a deleted or moved
  page, but comes with every saved draft too.
- **For editors**, build the site a second time, with `VITE_LOCALESS_PREVIEW=true`, `LOCALESS_PREVIEW=true` and a Preview token.

## SPA: rendered in the browser

The browser fetches, so the client's token is a Public token, which is in the JavaScript every visitor downloads:

```typescript
// src/localess.ts
import { localessClient } from '@localess/vue';

export const client = localessClient({
  origin: import.meta.env.VITE_LOCALESS_ORIGIN,
  spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID,
  token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN, // a Public token
});
```

```typescript
// src/main.ts
import 'virtual:localess';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';

createApp(App).use(router).mount('#app');
```

```typescript
// src/router.ts
import { createRouter, createWebHistory } from 'vue-router';
import CmsPage from './CmsPage.vue';
import NotFound from './NotFound.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/en' },
    {
      path: '/:locale(en|de)/:path(.*)*', // your space's locales: the client does not list them
      component: CmsPage,
      props: route => ({ locale: route.params.locale, slug: [route.params.path ?? []].flat().join('/') || 'home' }),
    },
    { path: '/:rest(.*)*', component: NotFound },
  ],
});
```

`App.vue` holds a `<RouterView />`, and `NotFound.vue` is your own page for a missing document. The page fetches again when the slug or the
locale changes, since Vue Router keeps the component when only the route's parameters change:

```vue
<!-- src/CmsPage.vue -->
<script setup lang="ts">
import { LocalessApiError, LocalessDocument, type Content } from '@localess/vue';
import { ref, watch } from 'vue';
import type { Page } from '../.localess/localess';
import { client } from './localess';
import NotFound from './NotFound.vue';

const props = defineProps<{ slug: string; locale: string }>();
const content = ref<Content<Page>>();
const failure = ref<'missing' | 'down'>();

watch(
  () => [props.slug, props.locale] as const,
  async ([slug, locale], _previous, onCleanup) => {
    let current = true;
    onCleanup(() => (current = false)); // a slow answer must not replace the page the visitor is on now
    try {
      const loaded = await client.getContentBySlug<Page>(slug, { locale, resolveLink: true });
      if (!current) return;
      content.value = loaded;
      failure.value = undefined;
    } catch (error) {
      if (current) failure.value = error instanceof LocalessApiError && error.status === 404 ? 'missing' : 'down';
    }
  },
  { immediate: true }
);
</script>

<template>
  <NotFound v-if="failure === 'missing'" />
  <p v-else-if="failure" role="alert">The content could not be loaded. Try again later.</p>
  <LocalessDocument v-else-if="content" :document="content" />
</template>
```

The previous page stays until the next one is there. The host must answer every path it has no file for with `index.html`.

A Public token reads published content only. What that means for the page an editor opens: [visual-editor.md](visual-editor.md#drafts).
