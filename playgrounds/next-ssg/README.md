# Localess + Next.js (Static Export)

The static-export counterpart to the `next-ssr` playground: same content model, but built with `output: 'export'` in `next.config.ts`, so
there's no request-time server. It fetches with `@localess/react/ssr` at build time and renders with the default export's client-side
`LocalessDocument`, instead of `/rsc`, whose Server Action needs a live server (see
[nextjs.md](https://github.com/localess/localess-js/blob/main/packages/react/docs/nextjs.md#live-editing-on-a-static-export)).

## What this demonstrates

- Fully static-exported Next.js app reading Localess content at **build time**
- **Live editing in the Visual Editor** on the static export: `src/app/[[...path]]/page-client.tsx` (`'use client'`) calls
  `defineLocaless()` with the components and `enableSync: true`, and renders the default export's `LocalessDocument`, which applies the
  editor's edits in the browser. It takes no token, so there is none in any file of the site, which `npm run test:playgrounds` checks. Sync
  does nothing outside an iframe, so one build serves visitors and the editor here; for a real site, build twice instead: the public site
  with sync off, and a preview build for the editor with it on
- Every locale pre-rendered via `generateStaticParams()` in `src/app/[[...path]]/page.tsx` — one static HTML file per page and locale, plus
  `/`, which redirects to the default locale
- The same active-locale nav link + theme toggle UX patterns as the `next-ssr` playground, still purely client-side additions on top of the
  static HTML
- **Translations** for interface text: the page fetches `getTranslations()` for its locale at build time next to the content, and the nav
  names each locale from the `locale.<id>` keys (`localeName()` in `src/shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with a meta refresh the page renders for it,
  since a static export has no server to redirect, a path outside every locale is a 404, and content links keep the page's locale
  (`localeHref()` in `src/shared/utils/route.ts` prefixes what `findLink` returns), and `ContentLink` renders them through `next/link`, so
  following one navigates client-side; the header's locale links go through `next/link` as well

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)).

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Run `npm run build` to produce the static export in `out/`. It deletes
`.next/cache/fetch-cache` first: `next build` would otherwise reuse the content of the last build.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `src/shared/utils/localess-options.ts`, and `token` in `src/shared/utils/localess.ts` (pre-filled with the
mock Localess API's values), with your own. The token is only read at build time, never shipped to the browser: `localess.ts` imports
`server-only`, so the build fails if a Client Component imports it.

With `LOCALESS_PREVIEW=true` the build prerenders drafts: for a static site only editors can open, since the drafts are in its HTML.

Then set `SPACE_DEFAULT_LOCALE` in `src/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                      | Shows                                                                                                                                                                                                                                                                                          |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/shared/utils/localess.ts`            | The client that fetches the pages at build time, with the token                                                                                                                                                                                                                                |
| `src/shared/utils/localess-options.ts`    | The origin and space both sides share                                                                                                                                                                                                                                                          |
| `src/shared/utils/localess-components.ts` | The components map, registered in the browser                                                                                                                                                                                                                                                  |
| `src/app/[[...path]]/page-client.tsx`     | The browser's `defineLocaless()` with `enableSync: true`, and the client-side `LocalessDocument`                                                                                                                                                                                               |
| `src/app/[[...path]]/page.tsx`            | `generateStaticParams()` enumerating every locale × slug combination                                                                                                                                                                                                                           |
| `src/shared/utils/route.ts`               | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                        |
| `src/shared/components/content-link.tsx`  | `ContentLink`: a content link through `next/link`, or a plain `<a>` for a URL outside the site                                                                                                                                                                                                 |
| `src/components/localess/`                | The schema components, on `@localess/react`: `page.tsx`, `button.tsx`, and for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) `fields.tsx`, `card.tsx`, `level.tsx`, `target.tsx` and `edgecases.tsx`                       |
| `src/shared/components/rich-text/`        | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each |

## Learn more

- [Localess React docs — Static Rendering](https://github.com/localess/localess-js/blob/main/packages/react/docs/nextjs.md#ssg-a-static-export)
- [Next.js static export docs](https://nextjs.org/docs/app/building-your-application/deploying/static-exports)
