# Localess + TanStack Start (SSR)

[TanStack Start](https://tanstack.com/start) with file-based routing, rendering [Localess](https://github.com/localess/localess) content through `@localess/react`'s Vite plugin.

## What this demonstrates

- `localess()` from `@localess/react/vite` in `vite.config.ts`, alongside `tanstackStart()` — automates `localessInit()` and component registration for this Vite-based SSR framework
- A server function (`getPageContent`, see `src/shared/server/` or the route's `loader`) fetching CMS content, called from the root/catch-all route
- Active-locale detection via `useLocation()` + `resolveLocaleAndSlug()` in `src/routes/__root.tsx`, driving both an active-locale nav link and a light/dark theme toggle (`src/components/theme-toggle.tsx`) — UX patterns on top of the SDK, not part of its API
- **Translations** for interface text: the root route's `loader` calls the `getTranslations` server function (`src/shared/server/get-translations.ts`) for the URL's locale, and the nav names each locale from the `locale.<id>` keys (`localeName()` in `src/shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirect()` in the loader of `src/routes/$.tsx`, a path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in `src/shared/utils/route.ts` prefixes what `findLink` returns), and `ContentLink` renders them through TanStack Router's `Link` to the catch-all route, so following one navigates client-side; the header's locale links go through TanStack Router's `Link` as well, and the root route's `shouldReload: true` loads the new locale's translations, since its match stays the same across pages

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at it (`http://127.0.0.1:4400`, space `e2e-space`, token `pub_E2ePublicToken000000000000000000000000`), so it runs with no real space, token or network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)). In CI, `npm run test:playgrounds` builds it, starts its server and checks every page it answers.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (port fixed in `vite.config.ts`'s `dev` script).

## Point it at your own Localess space

Edit the `localess({...})` options in `vite.config.ts` — replace `origin`, `spaceId`, and `token` (pre-filled with the mock Localess API's values) with your own.

> `localess()`'s `token` option is bundled into the client — there's no public/secret token split for this plugin yet. Treat it as a public value (see the "Known gap" note in [`@localess/react`'s AGENTS.md](https://github.com/localess/localess-js/blob/main/packages/react/AGENTS.md)).

Then set `SPACE_DEFAULT_LOCALE` in `src/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads, `locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                     | Shows                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vite.config.ts`                         | `localess()` plugin setup                                                                                                                                                                                                                                                                                                                                     |
| `src/components/localess/`               | Schema components registered by `componentsDir`; `teaser-card.tsx` serves the schema `teaser-card`; `fields.tsx`, `card.tsx`, `level.tsx` and `target.tsx` serve several schemas each through `components` entries in `vite.config.ts`, for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) |
| `src/routes/__root.tsx`                  | Active-locale detection, nav links, theme toggle                                                                                                                                                                                                                                                                                                              |
| `src/routes/$.tsx`                       | Catch-all route resolving a CMS slug                                                                                                                                                                                                                                                                                                                          |
| `src/shared/utils/route.ts`              | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                                                                       |
| `src/shared/components/content-link.tsx` | `ContentLink`: a content link through TanStack Router's `Link` to the catch-all route `/$`, or a plain `<a>` for a URL outside the site                                                                                                                                                                                                                       |
| `src/shared/components/rich-text/`       | Rich text and markdown with this app's own elements (`SiteRichText`, on `/en/fields/plain`): a link that asks before leaving the site, a code block with a caption, heading anchors and classes                                                                                                                                                               |

## Learn more

- [Localess React docs — Vite Plugin for SSR Frameworks](https://github.com/localess/localess-js/blob/main/packages/react/docs/vite-plugin.md)
- [TanStack Start docs](https://tanstack.com/start)
