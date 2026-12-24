# Localess + Next.js (App Router / RSC)

A [Next.js](https://nextjs.org) App Router app rendering [Localess](https://github.com/localess/localess) content via `@localess/react/rsc`.
Bootstrapped with `create-next-app`; see [the React docs](https://github.com/localess/localess-js/blob/main/packages/react/docs/nextjs.md)
and [`@localess/react`'s AGENTS.md](https://github.com/localess/localess-js/blob/main/packages/react/AGENTS.md) for the full API this
playground exercises.

## What this demonstrates

- Server/Client component split with `@localess/react/rsc` — `src/shared/utils/localess.ts` creates the client that fetches
  (`localessClient()`, with the token) and sets up rendering (`defineLocaless()`, without one); content fetched in a Server Component, live
  sync handled by `LocalessDocument`
- A `[[...path]]` catch-all page (`src/app/[[...path]]/page.tsx`) resolving any CMS slug, including the root `/` as `home`
- Locale routing with an active-locale nav link indicator and a light/dark theme toggle (`src/components/theme-toggle.tsx`) — these two are
  plain UX patterns built on top of the SDK, not part of its public API
- A schema component registry under `src/components/localess/`
- **Translations** for interface text: the page fetches `getTranslations()` for its locale next to the content, and the nav names each
  locale from the `locale.<id>` keys (`localeName()` in `src/shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirect()` in
  `src/app/[[...path]]/page.tsx`, a path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in
  `src/shared/utils/route.ts` prefixes what `findLink` returns), and `ContentLink` renders them through `next/link`, so following one
  navigates client-side; the header's locale links go through `next/link` as well

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)). In CI, `npm run test:playgrounds` builds it, starts its server
and checks every page it answers.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Preview deployment

Editors need to see drafts, visitors must not. So a real site is deployed twice: the public site, and a preview deployment that editors open
in the Visual Editor. This playground reads `LOCALESS_PREVIEW` when its server starts, so one build can serve as either:

```bash
npm run build
LOCALESS_PREVIEW=true npm start
```

`src/shared/utils/localess.ts` then reads drafts (`version: "draft"`) and keeps no cache, so a reload shows what was just saved. With the
mock, Home's title ends in "(draft)", and `/en/blog/upcoming`, which was never published, is a page instead of a 404. Drafts need a Preview
token. This playground uses one for both; a real public site can use a Public token.

## Point it at your own Localess space

`src/shared/utils/localess.ts` is pre-filled with the mock Localess API's values. Replace `origin`, `spaceId`, and `token` there with your
own space's values to use your own content. The file imports `server-only`, so the build fails if a Client Component imports it, and the
token stays on the server.

Then set `SPACE_DEFAULT_LOCALE` in `src/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                     | Shows                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/shared/utils/localess.ts`           | `localessClient()`, with the token, and `defineLocaless()`, with the components                                                                                                                                                                                                                                 |
| `src/shared/utils/locales.ts`            | Supported locale list, and each locale's name for the nav                                                                                                                                                                                                                                                       |
| `src/app/[[...path]]/page.tsx`           | Catch-all routing + slug resolution                                                                                                                                                                                                                                                                             |
| `src/shared/utils/route.ts`              | `resolveLocaleAndSlug` — splitting a path into locale + CMS slug; and `localeHref()`, which gives content links the page's locale                                                                                                                                                                               |
| `src/shared/components/content-link.tsx` | `ContentLink`: a content link through `next/link`, or a plain `<a>` for a URL outside the site                                                                                                                                                                                                                  |
| `src/components/localess/`               | The registered schema components: `page.tsx`, `button.tsx`, and for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) `fields.tsx`, `card.tsx`, `level.tsx`, `target.tsx` and `edgecases.tsx`, each registered for its schemas in `localess.ts` |
| `src/components/theme-toggle.tsx`        | Dark-mode toggle (not an SDK feature)                                                                                                                                                                                                                                                                           |
| `src/shared/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each                  |

## Learn more

- [Localess React docs](https://github.com/localess/localess-js/blob/main/packages/react/docs/nextjs.md)
- [Next.js Documentation](https://nextjs.org/docs)
