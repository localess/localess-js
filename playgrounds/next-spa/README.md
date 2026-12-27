# Localess + Next.js (SPA)

A browser-only [Next.js](https://nextjs.org) app: `output: 'export'` writes one page, `out/index.html`, which the host answers every path
with, and which renders the site in the browser. Every page reads Localess there, with a **Public** token, through `@localess/react`.

**Prefer [`next-ssr`](../next-ssr) or [`next-ssg`](../next-ssg) for a site made of Localess pages:** they deliver the content in the HTML
and keep the token private. Next.js has no SPA mode of its own; this playground shows how far `output: 'export'` goes when an app has to be
browser-only.

## What this demonstrates

- `src/shared/localess.ts` creates the client with `localessClient()` and a **Public** token, which is in the bundle every visitor downloads
- **One page for every URL:** `src/app/[[...path]]/page.tsx` lists the path `/` alone in `generateStaticParams()`, and loads the site with
  `next/dynamic` and `ssr: false`, so the build renders nothing that depends on a URL and reads nothing from Localess
- `src/site.tsx`, a Client Component, calls `defineLocaless()` with the components and `enableSync` for the Visual Editor's live edits. It
  takes no token. It reads the URL with `usePathname()`, and shows the document, the missing page (`data-e2e="not-found"`), or that Localess
  is down (`data-e2e="error"`)
- **Links through `history.pushState()`** in `src/shared/components/site-link.tsx`, which Next.js follows, so a click, back and forward load
  no new page. `next/link` asks the host for files of the next page, which this build does not have, and then loads the page in full
- Fetching with `useEffect` in `src/shared/utils/use-loaded.ts`, which ignores an answer of a page the visitor has left. TanStack Query and
  SWR do the same job
- **Translations** for the header, read for the URL's locale (`localeName()` in `src/shared/utils/locales.ts`), falling back to the built-in
  names when they cannot load
- **Every page is under a locale**, `/<locale>/<slug>`: `/` goes to `SPACE_DEFAULT_LOCALE`, a path outside every locale is the missing page,
  and content links keep the page's locale (`localeHref()` in `src/shared/utils/route.ts`)

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground points at it
(`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Run `npm run build` to build the app into `out/`. A host must answer every path it has no file for with `index.html`, as an SPA needs.

## Point it at your own Localess space

Replace `origin`, `spaceId` and `token` in `src/shared/localess.ts` with your own, and keep the token a **Public** one. Then set
`SPACE_DEFAULT_LOCALE` in `src/shared/utils/locales.ts` to your space's default locale, and add the translation keys the header reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                  | Shows                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------ |
| `next.config.ts`                      | `output: 'export'` in the build, not in `next dev`                                   |
| `src/app/[[...path]]/`                | The one page, and `browser-only.tsx`, which keeps the site out of the build          |
| `src/site.tsx`                        | `defineLocaless()`, the header, the document, the missing page and the error message |
| `src/shared/localess.ts`              | The space, and `localessClient()` with a Public token                                |
| `src/shared/components/site-link.tsx` | A link that navigates without a page load                                            |
| `src/shared/utils/use-loaded.ts`      | The fetch in the browser                                                             |
| `src/components/localess/`            | The schema components                                                                |
| `src/shared/components/rich-text/`    | Rich text and markdown with other elements, on `/en/rich-text`                       |

## Learn more

- [Localess React docs: Next.js as a browser-only app](https://github.com/localess/localess-js/blob/main/packages/react/docs/nextjs.md#spa-one-exported-page-rendered-in-the-browser)
