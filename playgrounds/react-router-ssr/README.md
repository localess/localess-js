# Localess + React Router v7 (SSR)

[React Router v7](https://reactrouter.com/) in framework mode (`ssr: true`), rendering [Localess](https://github.com/localess/localess)
content through `@localess/react`'s Vite plugin. TailwindCSS for styling.

## What this demonstrates

- `localess()` from `@localess/react/vite` in `vite.config.ts` — replaces a hand-written `defineLocaless()` call with a Vite plugin that
  wires up initialization and component auto-registration for both the SSR and client module graphs
- Fetching on the server only: the loaders use the client of `app/shared/server/localess.server.ts`, the one file with a token
- A catch-all route (`app/routes/catch-all.tsx`) resolving any CMS slug through a loader
- An active-locale nav link indicator and light/dark theme toggle (`app/components/theme-toggle.tsx`) in `app/root.tsx` — UX patterns built
  on the SDK, not part of its API
- **Translations** for interface text: a `loader` on the root route (`app/root.tsx`) fetches `getTranslations()` for the URL's locale, read
  from the route's `params["*"]` (the URL of a data request ends in `.data`, so `/fr` loads `/fr.data`), and `Layout` reads it with
  `useRouteLoaderData('root')` to name each locale in the nav from the `locale.<id>` keys (`localeName()` in `app/shared/utils/locales.ts`).
- **Every page is under a locale**, `/<locale>/<slug>`: `/` redirects to `SPACE_DEFAULT_LOCALE` with `redirect()` in the catch-all loader
  (`app/routes/catch-all.tsx`), a path outside every locale is a 404, and content links keep the page's locale (`localeHref()` in
  `app/shared/utils/route.ts` prefixes what `findLink` returns), and `ContentLink` renders them through React Router's `Link`, so following
  one navigates client-side; the header's locale links go through React Router's `Link` as well

## Run it

Start the mock Localess API first, from the repository root and in its own terminal: `npm run e2e:mock`. This playground's config points at
it (`http://127.0.0.1:4400`, space `e2e-space`, token `prv_E2ePreviewToken00000000000000000000000`), so it runs with no real space, token or
network. The content is the mock's fixtures ([`e2e/`](../../e2e/README.md)). In CI, `npm run test:playgrounds` builds it, starts its server
and checks every page it answers.

```bash
npm install
npm run dev
```

Open the local URL printed in the terminal (Vite's default is `http://localhost:5173`).

## Preview deployment

Editors need to see drafts, visitors must not. So a real site is deployed twice: the public site, and a preview deployment that editors open
in the Visual Editor. This playground reads `LOCALESS_PREVIEW` when its server starts, so one build can serve as either:

```bash
npm run build
LOCALESS_PREVIEW=true npm start
```

`app/shared/server/localess.server.ts` then reads drafts (`version: "draft"`) and keeps no cache, so a reload shows what was just saved.
With the mock, Home's title ends in "(draft)", and `/en/blog/upcoming`, which was never published, is a page instead of a 404. Drafts need a
Preview token. This playground uses one for both; a real public site can use a Public token.

## Point it at your own Localess space

Replace `origin` and `spaceId` in `vite.config.ts` and in `app/shared/server/localess.server.ts`, and `token` in the latter, with your own:
they are pre-filled with the mock Localess API's values.

The token is only in `app/shared/server/localess.server.ts`. The `.server` in its name keeps the file out of the browser bundle, so a
Preview token is safe there. `localess()` takes no token.

Then set `SPACE_DEFAULT_LOCALE` in `app/shared/utils/locales.ts` to your space's default locale, and add the translation keys the nav reads,
`locale.<id>` for each locale in `LOCALES`; without them it shows each locale's `name`.

## Key files

| File                                     | Shows                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/shared/server/localess.server.ts`   | The client that fetches, with the token                                                                                                                                                                                                                                                                                                                       |
| `vite.config.ts`                         | `localess()` plugin setup, `componentsDir`, `fallbackComponent`                                                                                                                                                                                                                                                                                               |
| `app/components/localess/`               | Schema components registered by `componentsDir`; `teaser-card.tsx` serves the schema `teaser-card`; `fields.tsx`, `card.tsx`, `level.tsx` and `target.tsx` serve several schemas each through `components` entries in `vite.config.ts`, for the mock's field-kind documents (`fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`, `targets/*`) |
| `app/routes/catch-all.tsx`               | Loader-based slug resolution and rendering                                                                                                                                                                                                                                                                                                                    |
| `app/shared/utils/route.ts`              | `resolveLocaleAndSlug`, and `localeHref()`, which gives content links the page's locale                                                                                                                                                                                                                                                                       |
| `app/shared/components/content-link.tsx` | `ContentLink`: a content link through React Router's `Link`, or a plain `<a>` for a URL outside the site                                                                                                                                                                                                                                                      |
| `app/root.tsx`                           | Active-locale nav links + theme toggle                                                                                                                                                                                                                                                                                                                        |
| `app/shared/components/rich-text/`       | Rich text and markdown with other elements, on `/en/rich-text`. `SiteRichText`: the ones this app chose, a link that asks before leaving the site, a code block with a caption, heading anchors and classes; `every-element` replaces every element, and `variants.ts` adds attributes to each                                                                |

## Learn more

- [Localess React docs — React Router](https://github.com/localess/localess-js/blob/main/packages/react/docs/react-router.md#ssr-pages-rendered-on-a-server)
- [React Router docs](https://reactrouter.com/)
