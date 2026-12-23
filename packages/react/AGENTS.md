# `@localess/react`: guide for coding agents

React integration for the Localess headless CMS: it renders Localess content with your React
components, edits it live in the Localess Visual Editor, and renders rich text and assets. This guide
and the `docs/` folder next to it ship with the package, so they describe the installed version.
Prefer them to what you remember: earlier majors had different APIs. Paths in this file, such as
`docs/setup.md`, are relative to the folder that holds it: the installed package.

This guide is for code that uses the package. To work on the package itself, in the localess-js
repository, follow its `CONTRIBUTING.md` and the repository's `CLAUDE.md` instead.

## Pick the entry point first

| You are writing | Import from |
|---|---|
| Next.js App Router: Server Components, and `'use client'` files | `@localess/react/rsc` |
| A client-rendered app, or a `'use client'` file outside App Router | `@localess/react` |
| Server rendering without live editing | `@localess/react/ssr` |
| Next.js `output: 'export'` with live editing (never `/rsc`) | `/ssr` in the page, `@localess/react` in its `'use client'` file |
| `vite.config.ts` of TanStack Start, React Router v7 or Remix Vite | `@localess/react/vite` |

Details: `docs/entry-points.md`.

## Rules

- **`defineLocaless()` renders, `localessClient()` fetches.** Only the client takes a token;
  `defineLocaless()` (components, live editing) returns nothing. Keep the client in a server-only
  file (`import 'server-only'` in Next.js, `*.server.ts` in React Router and TanStack Start).
- **Tokens: a Preview token stays on the server**, and `localessClient()` throws for one in a browser;
  a browser that fetches gets a Public one. `mgt_…` tokens are for `@localess/cli`.
- **In Next.js, the server's `defineLocaless()` does not reach `'use client'` files:** `resolveAsset`
  returns `''` there and `LocalessComponent` finds nothing. Keep schema components on the server.
  Only a file rendering `@localess/react`'s `LocalessDocument` calls it again.
- **No fetching hook:** use a router loader, TanStack Query or SWR.
- **Import from an `@localess/react` entry point, never `@localess/client`.**
- **Components are matched on `data._schema`** (with the underscore). The Vite plugin's
  `componentsDir` matches by type name: `hero-banner.tsx` serves `HeroBanner`.
- **Fetch with `resolveLink: true`** (and `resolveReference`, `resolveAsset` as needed) and **pass
  `links`, `references`, `assets` and `locale` down** to every nested `LocalessComponent`, or `findLink`
  returns `/not-found`. Its paths have no locale prefix.
- **A missing slug throws `LocalessApiError` with `status === 404`:** render the framework's 404 page
  and rethrow every other error.
- **Switch the preview deployment on a variable of your own**, not `NODE_ENV` (a deployed preview is a
  production build): there `enableSync: true`, `version: 'draft'`, `cacheTTL: false`, a Preview token.
  Elsewhere sync stays off: with `/rsc`, anyone who can reach a sync-enabled server can send it edits.
- **Build asset URLs with `resolveAsset`, `resolveAssetOriginal` or `resolveAssetDownload`**, never
  `download` or `f: 'original'`.
- **In Next.js, cache with `fetchInit`**: Next.js cannot revalidate `cacheTTL`'s cache.
- **Type content from one source:** `npx @localess/cli type generate` writes
  `.localess/localess.d.ts`; with schemas in code, use `InferContent` from `@localess/schema`.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/entry-points.md` | choose an import path; what `/ssr` and `/rsc` include and leave out |
| `docs/setup.md` | set up `defineLocaless()` and `localessClient()`; pick a token; register components; use generated types; fetch in a locale; route CMS pages; cache and revalidate in Next.js |
| `docs/browser-fetching.md` | fetch in a browser-only app: a router loader, TanStack Query, SWR, `useEffect` |
| `docs/components.md` | render content with `LocalessComponent` or `LocalessDocument`; write a schema component; add editor attributes |
| `docs/visual-editor.md` | turn on live editing; let the editor frame your site; how `/rsc` live editing works and its security checks; patterns for server-fetched pages; sync functions and events |
| `docs/prerendering.md` | render statically with `/ssr`; live editing on a Next.js static export; prerender CMS pages with React Router v7, TanStack Start or Next.js |
| `docs/vite-plugin.md` | set up `@localess/react/vite`; a page route; components from a folder; `fallbackComponent` |
| `docs/content-helpers.md` | resolve links with `findLink`; read references with `findReference`; render rich text and Markdown; build asset URLs; `findAsset` |
| `docs/api-reference.md` | look up every export by entry point |
