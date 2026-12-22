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
| Next.js `output: 'export'` with live editing | `/ssr` in the page, `@localess/react` in its `'use client'` file |
| `vite.config.ts` of TanStack Start, React Router v7 or Remix Vite | `@localess/react/vite` |

The default export's `LocalessDocument` and `useLocaless` call React hooks and fail in a Server
Component. Details: `docs/entry-points.md`.

## Rules

- **Tokens: a Preview token stays on the server; the browser gets a Public token** (published content
  only). Browser code: a client-side `localessInit()`, `useLocaless`, the Vite plugin's `token`.
  Management tokens (`mgt_…`) are for `@localess/cli` only.
- **A `'use client'` file using `useLocaless`, the client-side `LocalessDocument` or a sync function
  needs its own `localessInit()`** with a Public token: the server's call does not reach the browser
  bundle. `/rsc`'s `LocalessDocument` needs none.
- **Import from an `@localess/react` entry point, never `@localess/client`.** Build scripts that need
  their own client use `localessClient` from `@localess/react/ssr`.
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
  The Vite plugin's token is Public: never set `dangerouslyAllowPreviewTokenInBrowser`.
- **Build asset URLs with `resolveAsset`, `resolveAssetOriginal` or `resolveAssetDownload`**, never
  `download` or `f: 'original'`.
- **In Next.js, cache with `fetchInit`**: Next.js cannot revalidate `cacheTTL`'s cache.
- **Type content from one source:** `npx @localess/cli type generate` (after `login`) writes
  `.localess/localess.d.ts`; with schemas in code, use `InferContent` from `@localess/schema` instead.
  `Content` and `LocalessSchemaProps` come from `@localess/react`.

## Docs

Open only the file the task needs.

| File | Read it to |
|---|---|
| `docs/entry-points.md` | choose an import path; what `/ssr` and `/rsc` include and leave out |
| `docs/setup.md` | pick a token; call `localessInit()`, register components, use generated types, fetch content in a locale, route CMS pages, cache and revalidate in Next.js, set up Next.js App Router |
| `docs/components.md` | render content with `LocalessComponent`, `LocalessDocument`, `useLocaless` or `useLocalessContent`; write a schema component; add editor attributes |
| `docs/visual-editor.md` | turn on live editing; let the editor frame your site; how `/rsc` live editing works and its security checks; patterns for server-fetched pages; sync functions and events |
| `docs/prerendering.md` | render statically with `/ssr`; live editing on a Next.js static export; prerender CMS pages with React Router v7, TanStack Start or Next.js |
| `docs/vite-plugin.md` | set up `@localess/react/vite`; a complete page route; components from a folder; `fallbackComponent` |
| `docs/content-helpers.md` | resolve links with `findLink`; read references with `findReference`; render rich text and Markdown; build asset URLs; `findAsset` |
| `docs/api-reference.md` | look up every export by entry point |
