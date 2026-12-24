# Upgrading from 4.x to 5.0

This guide takes a site from `@localess/*` 4.1 to 5.0. Do the steps in order: the first five apply to every site, step 6 has a part for your
framework. The [changelog](CHANGELOG.md) has the reasons and every detail.

Coming from 3.x? Upgrade to 4.1.0 first, with the changelog's `4.0.0` and `4.0.1` sections.

**For AI coding agents:** do the steps in order. After each one, run the project's type check (`tsc --noEmit`, `vue-tsc`, `svelte-check`,
`astro check` or `ng build`). Then go through [Changes no error tells you about](#changes-no-error-tells-you-about) by hand: a type check
does not find those. Never put a Preview or Management token where a browser can load it.

## What you need

|                                 | 4.x              | 5.0                                                                            |
| ------------------------------- | ---------------- | ------------------------------------------------------------------------------ |
| Localess                        | 4.x (Firebase)   | **5.0** (self-hosted). The 5.0 packages do not work with 4.x                   |
| Node.js                         | 24.0             | 24.0; Angular 22 and `@localess/cli` need 24.15                                |
| Angular                         | 21 or 22         | **22**, with TypeScript 6                                                      |
| React, Vue, Svelte, Astro, Nuxt | unchanged        | React 17 to 19, Next.js 13 to 16, Vue 3.4+, Svelte 5, Astro 6 or 7, Nuxt 4     |
| Module format                   | ESM and CommonJS | ESM only. `require()` still works on Node.js 24. [Jest needs a setting](#jest) |

All `@localess/*` packages have one version number: upgrade them together.

## 1. Move the space to Localess 5

Import your space into Localess 5:
[Migrating from a Firebase install](https://github.com/localess/localess/blob/main/docs/deployment/migrate-from-firebase.md). The import
leaves this to you, in Localess 5:

- **Publish the content and the translations.** Nothing is published after an import, so with a Public token every page and every
  translation is a 404 until you do. Publishing a folder publishes every document in it.
- **Create the tokens.** Only a Preview token exists after an import.
- **Turn the webhooks on again.** They are imported, but disabled.
- **Add the environment** your editors preview the site in, if it moves: Settings → Visual Editor.

Then collect the new values, because **all of them change**:

- the origin
- the space ID
- the tokens. Tokens of 4.x do not work any more. Create new ones in your space, in Settings → Access Tokens.

| Token                    | Reads                              | Where to use it                |
| ------------------------ | ---------------------------------- | ------------------------------ |
| **Public** (`pub_…`)     | published content and translations | anywhere, the browser included |
| **Preview** (`prv_…`)    | drafts too                         | on a server only               |
| **Management** (`mgt_…`) | used by `@localess/cli`            | your computer and CI only      |

`localessClient()` throws for a token that cannot work. Two cases are easy to meet: a Preview token in a browser, and a **Public token with
`version: 'draft'`**, which makes every page fail. In 4.x one token could read both versions; a deployment that shows drafts now needs a
Preview token.

Name the site's token `LOCALESS_API_TOKEN` on a server, and `VITE_LOCALESS_PUBLIC_TOKEN` in a browser-only app built with Vite (an Angular
CLI app keeps its Public token in `environment.ts`). Keep `LOCALESS_TOKEN` for the CLI, which reads it as its Management token. The 4.x docs
used that name for a site's token too.

## 2. Install 5.0

**On Angular 21, update Angular first:** `ng update @angular/core@22 @angular/cli@22`.

Then update every `@localess/*` package in `package.json`, for example:

```bash
npm install @localess/react@5
npm install --save-dev @localess/cli@5
```

## 3. Generate your types again

```bash
npx localess logout
npx localess login          # the new origin and space ID, and a Management token
npx localess type generate  # with the --path you used before, if any
```

- `--prefix` is gone. The helper types now start with `Localess` (`ContentData` is `LocalessContentData`), so they cannot clash with a
  schema's type.
- Every schema is a `type`, not an `interface`.

If your schemas are written in code with `@localess/schema`, do step 4 first.

## 4. Write kinds and types in lower case

Localess 5 stores and returns lower case only:

| 4.x                                                      | 5.0                                                     |
| -------------------------------------------------------- | ------------------------------------------------------- |
| `'ROOT'`, `'NODE'`, `'ENUM'`                             | `'root'`, `'node'`, `'enum'`                            |
| `'TEXT'`, `'MARKDOWN'`, `'SCHEMAS'`, … and `'RICH_TEXT'` | `'text'`, `'markdown'`, `'schemas'`, … and `'richtext'` |
| `'LINK'`, `'ASSET'`, `'REFERENCE'`                       | `'link'`, `'asset'`, `'reference'`                      |
| `'DOCUMENT'`, `'FOLDER'`                                 | `'document'`, `'folder'`                                |
| `fileTypes: ['IMAGE']`                                   | `fileType: 'image'`                                     |

```ts
// before
const links = await client.getLinks({ kind: 'DOCUMENT' });

// after
const links = await client.getLinks({ kind: 'document' });
```

In schemas written with `@localess/schema`, also:

- delete `defaultValue`: Localess never used it, and 5.0 has no such property
- take out a schema whose id starts with `localess`, such as `localess-hero`: that prefix is reserved, and Localess refuses a push that has
  one. Rename it in Localess first (Schemas → Edit ID), which works only while no document and no field uses it. Do not rename it in your
  code alone: that creates a second schema, and your content keeps the old one
- update the imports of files written by `schema pull`: each constant now has the schema's type name (`hero-banner` and `heroBanner` export
  `HeroBanner`)

Then run `npx localess schema validate <entry>`.

## 5. Fix what the type check finds in your components

**Untyped content has no fields.** `content.data.title` compiled as `any` before. Now give the content its type:

```ts
const content = await client.getContentBySlug<Page>('home');
```

That types the page, not the documents it refers to. Read those with `findReference`, and the props of a schema component with the generated
type, such as `LocalessSchemaProps<Hero>` in React:

```ts
const author = findReference<Author>(content.references, content.data?.author)?.data; // before: content.references[uri].data
```

`findAsset(content.assets, content.data?.image)` does the same for an asset. Both come from your framework's package.

**Rich text overrides are components with flat props.** `LocalessRichText` takes `components` instead of `renderers`, in every framework,
and a component gets `href`, `level` or `language` directly:

```tsx
// before
<LocalessRichText content={data.body} renderers={{ link: ({ attrs, children }) => <Link href={attrs.href}>{children}</Link> }} />

// after
<LocalessRichText content={data.body} components={{ link: ({ href, children }) => <Link href={href}>{children}</Link> }} />
```

In Svelte, Astro and Angular an override was a function that returned an HTML string. It is now a component of that framework:
[Svelte](packages/svelte/docs/content-helpers.md#overriding-a-node-or-mark),
[Astro](packages/astro/docs/content-helpers.md#overriding-a-node-or-mark),
[Angular](packages/angular/docs/content-helpers.md#overriding-a-node-or-mark). If you only added a class, use the new `attributes` instead:
`attributes={{ link: { class: 'link' } }}`. Functions that return a string stay `renderers`, in `renderRichTextToHtml()` and Angular's
`llRichText` pipe.

**Smaller ones:**

| 4.x                                                        | 5.0                                                               |
| ---------------------------------------------------------- | ----------------------------------------------------------------- |
| `space.localeFallback`                                     | `space.defaultLocale`                                             |
| `if (content.kind === 'FOLDER')` on fetched content        | delete it: fetched content is always a document                   |
| a rich text value built by hand without `type`             | add it: `{ type: 'doc', content: [...] }`                         |
| `parseMarkdownToRichText(markdown, { unsupported })`       | `parseMarkdownToRichText(markdown)`, which returns `{ doc }` only |
| `normalizeComponentKey()`, `toCamelCase()`                 | `schemaTypeName()`, from `@localess/model`                        |
| `createComponentIndex()`, `formatComponentKeyCollisions()` | removed                                                           |

## 6. Split setup and fetching

In 4.x one call registered your components **and** created the client, so a site rendered on a server also sent its token to the browser. In
5.0 these are two calls:

- **`defineLocaless()`** sets up rendering. It takes no token, and runs on the server and in the browser.
- **`localessClient({ token })`** fetches. It runs only where you fetch.

| Your site                      | Where `localessClient()` goes | Token             |
| ------------------------------ | ----------------------------- | ----------------- |
| Rendered on a server (SSR)     | a file only the server loads  | Public or Preview |
| Prerendered (SSG)              | a file only the build loads   | Public or Preview |
| Runs in the browser only (SPA) | the browser code              | **Public only**   |

The options of the old call go with them:

| Option                                                                              | Goes to                                                              |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `origin`, `spaceId`                                                                 | both                                                                 |
| `token`, `version`, `cacheTTL`, `cache`, `timeoutMs`, `retry`, `fetch`, `fetchInit` | `localessClient()`                                                   |
| `components`, `fallbackComponent`, `enableSync`                                     | `defineLocaless()`                                                   |
| `debug`                                                                             | both: the client logs requests, `defineLocaless()` the Visual Editor |

In Angular, `provideLocaless()` takes the place of `defineLocaless()`, and `provideLocalessClient()` that of `localessClient()`. With a Vite
plugin, Nuxt or Astro, the plugin, module or integration makes the `defineLocaless()` call.

**If your own code applies live edits** (`localessSyncOnDocument(id, data => …)`), apply the whole edit, not its data alone. An edit now
brings the links, references and assets that its data points to, and a link picked in the editor shows as `/not-found` without them. The old
code still compiles:

```ts
localessSyncOnDocument(content.id, data => render({ ...content, data })); // before

let current = content;
localessSyncOnDocument(content.id, (_data, edit) => {
  current = applyLiveEdit(current, edit); // after
  render(current);
});
```

Now do the part for your framework: [Next.js](#nextjs) · [React Router and TanStack Start](#react-router-and-tanstack-start) ·
[React in the browser only](#react-in-the-browser-only) · [Vue](#vue) · [Nuxt](#nuxt) · [Svelte](#svelte-and-sveltekit) · [Astro](#astro) ·
[Angular](#angular) · [`@localess/client` alone](#localessclient-alone)

### Next.js

```ts
// before
import { localessInit } from '@localess/react/rsc';

export const client = localessInit({ origin, spaceId, token, enableSync: true, components: { Page, Button } });
```

```ts
// after: src/localess.ts
import 'server-only';
import { defineLocaless, localessClient } from '@localess/react/rsc';

const origin = process.env.LOCALESS_ORIGIN!;
const spaceId = process.env.LOCALESS_SPACE_ID!;

export const client = localessClient({ origin, spaceId, token: process.env.LOCALESS_API_TOKEN! });

defineLocaless({ origin, spaceId, enableSync: true, components: { Page, Button } });
```

`getLocalessClient()` is removed: import `client` from this file instead.

`server-only` needs no install in Next.js. It fails the build when a Client Component imports the file.

### React Router and TanStack Start

In `vite.config.ts`, remove `token`, `version`, `cacheTTL` and `componentNaming` from the plugin. Set `componentsDir` if you did not: it no
longer defaults to `src`.

```ts
// before
localess({ origin, spaceId, token, enableSync: true, componentsDir: 'app/components/localess', componentNaming: 'camelCase' });

// after
localess({ origin, spaceId, enableSync: true, componentsDir: 'app/components/localess' });
```

File names now match schemas without a setting: `hero-banner.tsx` and `HeroBanner.tsx` both serve `hero-banner` and `HeroBanner`.

Rename the virtual module, in the root route and anywhere else you import it:

```ts
import 'virtual:localess-init'; // before
import 'virtual:localess'; // after
```

Create the client in a file whose name ends in `.server.ts`. Both frameworks refuse to put such a file in the browser's code:

```ts
// app/localess.server.ts (React Router) or src/localess.server.ts (TanStack Start)
import { localessClient } from '@localess/react';

export const client = localessClient({
  origin: process.env.LOCALESS_ORIGIN!,
  spaceId: process.env.LOCALESS_SPACE_ID!,
  token: process.env.LOCALESS_API_TOKEN!,
});
```

Replace `getLocalessClient()` with this `client` in loaders and server functions.

In SPA mode there is no server: name the file without `.server`, and use a Public token
([React Router](packages/react/docs/react-router.md#spa-one-page-rendered-in-the-browser),
[TanStack Start](packages/react/docs/tanstack-start.md#spa-one-page-rendered-in-the-browser)).

Add the types of the virtual module to `tsconfig.json`, or TypeScript 6 refuses the import. Do not `import` that entry anywhere:

```json
{ "compilerOptions": { "types": ["vite/client", "@localess/react/vite/virtual-modules"] } }
```

### React in the browser only

```tsx
// before: main.tsx
localessInit({ origin, spaceId, token, enableSync, components: { Page, Button } });
```

```tsx
// after: src/localess.ts
import { localessClient } from '@localess/react';

export const space = { origin: import.meta.env.VITE_LOCALESS_ORIGIN, spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID };

export const client = localessClient({ ...space, token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN });
```

```tsx
// after: src/main.tsx
import { defineLocaless } from '@localess/react';
import { space } from './localess';

defineLocaless({ ...space, enableSync, components: { Page, Button } });
```

`useLocaless()` is removed. Fetch with a router loader, TanStack Query, SWR or `useEffect`, and render with `LocalessDocument`, which
applies live edits: [examples of each](packages/react/docs/vite.md).

### Vue

`Localess` is no longer a Vue plugin:

```ts
// before: main.ts
import { Localess } from '@localess/vue';

app.use(Localess, { origin, spaceId, token, enableSync: true, components: { Page, Button } });
```

```ts
// after: main.ts, before the app mounts
import { defineLocaless } from '@localess/vue';

defineLocaless({ origin, spaceId, enableSync: true, components: { Page, Button } });
```

```ts
// after: src/localess.ts, for a browser-only app
import { localessClient } from '@localess/vue';

export const client = localessClient({ origin, spaceId, token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN });
```

- Replace `useLocaless()` with this `client`. For asset URLs, use `resolveAsset()`.
- If the app is rendered on a server, create the client in a file only the server loads:
  [server rendering](packages/vue/docs/vite.md#ssr-pages-rendered-on-a-server).

**With the Vite plugin**, `localess()` now makes the `defineLocaless()` call for you:

```ts
// vite.config.ts
localess({ origin, spaceId, enableSync: true, componentsDir: 'src/components/localess' });

// main.ts, instead of the import of `virtual:localess-vue-components` and the setup call
import 'virtual:localess';
```

`componentNaming` is removed, and `componentsDir` has no default. Add `@localess/vue/vite/virtual-modules` to `types` in `tsconfig.json`.

### Nuxt

```ts
// before: nuxt.config.ts
localess: {
  origin, spaceId,
  token: process.env.LOCALESS_PUBLIC_TOKEN,
  serverToken: process.env.LOCALESS_TOKEN,
  componentNaming: 'camelCase',
}

// after
localess: {
  origin, spaceId,
  token: process.env.LOCALESS_API_TOKEN,
  componentsDir: '~/components/localess',
}
```

1. **Delete the old `token` first**, then rename `serverToken` to `token`. The old one was public; the new one stays on the server.
2. Rename the variable `NUXT_LOCALESS_SERVER_TOKEN` to `NUXT_LOCALESS_TOKEN`, and delete `NUXT_PUBLIC_LOCALESS_TOKEN` (an app with
   `ssr: false` on a static host: see below).
3. Set `componentsDir`: the old default, `~/components/localess`, is gone.
4. Remove `componentNaming`.
5. Replace `useLocaless()` in pages with a call to a server route that uses `useLocalessServerClient()`:
   [the Nuxt examples](packages/nuxt/docs/nuxt.md). For asset URLs, use `resolveAsset()`.

With `ssr: false` on a static host there is no server route. Set no `token`, keep a Public token in a `runtimeConfig.public` key of your own
(`NUXT_PUBLIC_LOCALESS_TOKEN` sets the example's `localessToken`), and create `localessClient()` in the browser:
[the SPA example](packages/nuxt/docs/nuxt.md#spa-one-page-rendered-in-the-browser).

### Svelte and SvelteKit

```svelte
<!-- before: +layout.svelte -->
<script lang="ts">
  import { localessInit } from '@localess/svelte';
  localessInit({ origin, spaceId, token, enableSync: true, components: { Page, Button } });
</script>

<!-- after -->
<script lang="ts">
  import { defineLocaless } from '@localess/svelte';
  defineLocaless({ origin, spaceId, enableSync: true, components: { Page, Button } });
</script>
```

Create one client in `src/lib/server/localess.ts` and import it in your `+page.server.ts` files. SvelteKit never sends a `server` folder to
the browser. Replace `getLocaless()` with this client, and use `resolveAsset()` for asset URLs.

**In every schema component**, spread `localessEditable` instead of using it as an action:

```svelte
<main use:localessEditable={data}>…</main> <!-- before -->
<main {...localessEditable(data)}>…</main> <!-- after -->
```

### Astro

```js
// before: astro.config.mjs
localess({ origin, spaceId, token, livePreview: true, enableFallbackComponent: true });

// after
localess({ origin, spaceId, livePreview: true, componentsDir: 'src/components/localess' });
```

- Move the options of the client to the client below.
- Set `componentsDir`: it no longer defaults to `src`. Remove `componentNaming`.
- Delete `enableFallbackComponent`. Replace `customFallbackComponent` with `fallbackComponent`.

Create the client in a file of your own:

```ts
// src/lib/localess.ts
import { localessClient } from '@localess/astro';
import { LOCALESS_API_TOKEN } from 'astro:env/server';

export const client = localessClient({ origin, spaceId, token: LOCALESS_API_TOKEN });
```

Declare the variable in `astro.config.mjs`:

```js
env: {
  schema: {
    LOCALESS_API_TOKEN: envField.string({ context: 'server', access: 'secret' }),
  },
},
```

Replace `getLocalessClient()` with this `client`. With `livePreview`, apply the whole edit, not its data alone:

```ts
content = { ...content, data: preview.data }; // before
content = applyLiveEdit(content, preview); // after, from '@localess/astro'
```

### Angular

Move the token out of `provideLocaless()`:

```ts
// before: app.config.ts
provideLocaless({ origin, spaceId, token, enableSync: true }, withLocalessComponents({ Page: PageComponent }));

// after: app.config.ts
provideLocaless({ origin, spaceId, enableSync: true }, withLocalessComponents({ Page: PageComponent }));
```

```ts
// after: app.config.server.ts, with server rendering or prerendering
providers: [provideServerRendering(withRoutes(serverRoutes)), provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! })];
```

- `version` and `cacheTTL` move to `provideLocalessClient()` too. Code that read them from `LOCALESS_CONFIG` injects
  `LOCALESS_CLIENT_CONFIG`.
- **Delete the second `provideLocaless()`** in `app.config.server.ts`, which the 4.x README asked for: `provideLocalessClient()` replaces
  it.
- **Delete the old token** from `environment.ts`, or wherever `app.config.ts` read it. A property nothing uses still ends up in the
  browser's files.
- **Set `LOCALESS_API_TOKEN` for `ng build` too.** The build loads `app.config.server.ts`, and stops with `Localess Token can't be empty`
  without it. Any valid token will do: the server reads the variable again when it starts.
- **With AnalogJS**, `app.config.server.ts` keeps Analog's own `provideServerRendering()`, from `@angular/platform-server` and without
  `withRoutes()`, and gets `provideLocalessClient()` next to it:

  ```ts
  providers: [provideServerRendering(), provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! })];
  ```

- **A browser-only app** calls `provideLocalessClient()` in `app.config.ts`, with a Public token.
- **With server rendering**, do not add it to `app.config.ts`: after a click, the browser reads the next page's content from your own site.
  What a visitor asks for later, such as search results, needs
  [a route of your own](packages/angular/docs/setup.md#something-a-visitor-asks-for-later-with-ssr-or-ssg): in 4.x the browser fetched it
  with the public token.
- **A missing page must answer `404`.** In 4.x a resolver could return `undefined` with status `200`. Now a click on a link to that page
  fails. Take the resolver of [fetching](packages/angular/docs/fetching.md), which does this:

  ```ts
  const response = inject(RESPONSE_INIT); // from '@angular/core', before the first `await`; null in the browser
  // … in `catch`, when the document is missing:
  if (response) response.status = 404;
  ```

  AnalogJS does not provide `RESPONSE_INIT`: with it a missing page keeps answering `200`. Use `injectResponse()` there, as in
  [AnalogJS](packages/angular/docs/analog.md):

  ```ts
  const response = injectResponse(); // from '@analogjs/router/tokens', before the first `await`; null in the browser
  // … in `catch`, when the document is missing:
  if (response) response.statusCode = 404;
  ```

- **Angular 22's server answers `400` for a host name it does not know.** List yours in `angular.json`, under the build option
  `security.allowedHosts`, or in the variable `NG_ALLOWED_HOSTS`. That includes `localhost`, when you start the production build on your
  computer: `NG_ALLOWED_HOSTS=localhost node dist/<app>/server/server.mjs`.
- **In a static site**, replace `PrerenderFallback.Client` with `PrerenderFallback.None`.
- `<ll-document>`'s `contentData` signal is now `content`, and holds the whole document: `contentData()?.title` becomes
  `content().data?.title`.
- **`SchemaComponent` has new members:** a `locale` input, `findReference()`, `findAsset()` and a private `assetService`. Rename a member of
  your own component that has one of these names (`TS2415`, `TS4114`, and `TS2322` at `withLocalessComponents()`).
- A test that provided `LocalessClientService` for asset URLs now provides `LocalessAssetService`.

### `@localess/client` alone

`localessClient()` takes the same options as before, with a new token. The functions for the Visual Editor (`localessEditable`,
`loadLocalessSync`, …) still work, but import them from `@localess/live-preview`: the ones in `@localess/client` are deprecated.

## 7. Update your scripts and CI

Create a **Management token** and put it in `LOCALESS_TOKEN`. `login` takes only such a token too.

| 4.x                                                    | 5.0                                                             |
| ------------------------------------------------------ | --------------------------------------------------------------- |
| `schema push --delete`, `--yes`                        | removed: `push` creates and updates. Delete schemas in Localess |
| `type generate --prefix`                               | removed                                                         |
| `translation pull --raw`, `diff --raw`                 | drop the option: this is what they do now                       |
| `translation pull --draft`, `diff --draft`             | removed                                                         |
| `translation push --type delete-missing-value`         | removed                                                         |
| `translation push --type delete-missing-key`           | runs with the space's default locale only                       |
| `LOCALESS_SKIP_VERSION_CHECK`                          | removed: a Localess newer than the CLI no longer stops it       |
| a failed `schema diff` or `translation diff`: exit `1` | exit `2`. `1` means only that something differs                 |
| `--verbose` lines on stdout                            | on stderr                                                       |

**`translation pull` now writes the values stored for the locale: unpublished ones too**, and without the default locale's text where one is
missing. In 4.x it wrote the published texts, with the gaps filled. If your site is built from the pulled file, it would show translations
nobody has published: read them with `client.getTranslations()` and a Public token instead.

## 8. Update the instructions for your AI agent

The packages no longer ship `SKILL.md`. Delete lines such as `@node_modules/@localess/react/SKILL.md` from `AGENTS.md` and `CLAUDE.md`, then
run:

```bash
npx localess agents-md
```

It writes the rules and the list of docs of your installed `@localess/*` packages into `AGENTS.md`, and creates a `CLAUDE.md` that points to
it if you have none.

## Changes no error tells you about

Go through this list by hand:

- **Components from a folder:** without `componentsDir`, nothing is registered, and every block shows "No component for schema …". The
  configuration printed at the start also warns about it.
- **Schema names in plain JavaScript or templates:** `=== 'ASSET'` or `=== 'FOLDER'` is now never true. Search your code for upper-case
  kinds.
- **Nuxt `token`:** left as it was, the old public token now becomes the server's token.
- **Svelte `use:localessEditable`:** it does nothing any more, so blocks cannot be selected in the Visual Editor. `svelte-check` reports it;
  the build does not.
- **`translation pull`** writes unpublished translations too ([step 7](#7-update-your-scripts-and-ci)).
- **Asset URLs moved** from `/api/v1/…` to `/api/cdn/v1/…`, on the new origin. Update what matches on them: `images.remotePatterns` in
  Next.js, a `Content-Security-Policy`, a proxy or CDN rule.
- **Live edits your own code applies** need `applyLiveEdit()` ([step 6](#6-split-setup-and-fetching)).
- **Rich text shows more:** tables, images and line breaks were text or missing. Check that your styles cover them.
- **A link without a usable address** renders as its text, not as `<a href="">`. `findLink()` returns `'#'` for an empty link field, which
  was `'/not-found'` or an error.
- **An empty image field** gives `''`, not `…/assets/null`. Render the image only when `data.image?.uri` is set.
- **A block without a component** shows a message that names its schema. In Angular it showed nothing before, and in Astro it failed the
  page. `fallbackComponent: false` hides such blocks, in every framework.
- **Angular on a server** now shares one cache between requests: a change in Localess shows after `cacheTTL`, 5 minutes by default.
- **`getLinks()` lists published documents only**, and all folders. In 4.x it listed every document, published or not. With a Preview token
  and `version: 'draft'` it still does. A link to an unpublished document is not resolved any more: `findLink()` returns `'/not-found'`.
- **Blocks have no `schema` any more**, only `_schema`. Search your code for `.schema` on content.

## Check the result

1. Start the site. In development it prints its configuration: origin, space, the type of the token and the number of components.
2. Open a page, a missing page, and a page in every locale.
3. Open a document in Localess 5, choose "Visual Editor" above it, select a block and edit a text. If the page is missing or does not
   connect, see "The page the editor opens" in your package's `docs/visual-editor.md`.
4. If the site is rendered on a server or prerendered, build it and check that no token is in the files the browser loads. This prints
   nothing when all is well:

   ```bash
   grep -rE "(pub|prv|mgt)_[A-Za-z0-9]{38}" dist/client   # or .next/static, .output/public, build/client, .svelte-kit/output/client, dist/<app>/browser
   ```

## Jest

Jest does not transform `node_modules`, and the packages are ES modules now. Add:

```js
transformIgnorePatterns: ['node_modules/(?!@localess/)'];
```

Vitest needs nothing.

## Names that changed

| Package                            | 4.x                                                                                                                       | 5.0                                      |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| react, svelte                      | `localessInit`                                                                                                            | `defineLocaless` and `localessClient`    |
| react, astro                       | `getLocalessClient`                                                                                                       | your own `client`                        |
| svelte                             | `getLocaless`, `LocalessSvelteInitOptions`                                                                                | your own `client`, `LocalessOptions`     |
| react                              | `useLocaless`, `UseLocalessOptions`                                                                                       | your router or data library              |
| react                              | `LocalessReactRichTextRenderers`                                                                                          | `LocalessReactRichTextComponents`        |
| angular                            | `LocalessRichText`'s `html` signal                                                                                        | removed                                  |
| react/vite                         | `virtual:localess-init`, `LocalessInitOptions`                                                                            | `virtual:localess`, `LocalessOptions`    |
| vue                                | `Localess`, `useLocaless`, `LOCALESS_INJECTION_KEY`                                                                       | `defineLocaless`, your own `client`      |
| vue                                | `LocalessVueRichTextRenderers`                                                                                            | `LocalessVueRichTextComponents`          |
| vue/vite                           | `virtual:localess-vue-components`                                                                                         | `virtual:localess`                       |
| astro                              | `@localess/astro/FallbackComponent.astro`                                                                                 | the `fallbackComponent` option           |
| client, react, vue, astro, angular | `normalizeComponentKey`, `ComponentNamingStrategy`                                                                        | `schemaTypeName`, from `@localess/model` |
| client, angular                    | `splitComponentWords`, `createComponentIndex`, `formatComponentKeyCollisions`, `DEFAULT_COMPONENT_NAMING` and their types | removed                                  |
| richtext                           | `emptyDocument()`, `UnsupportedTracker`                                                                                   | `{ type: 'doc', content: [] }`; removed  |
| live-preview                       | `resetSyncForTest`, `SyncController.reset()`                                                                              | removed; in tests, `init(origin, false)` |
