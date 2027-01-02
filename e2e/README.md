# End-to-end tests against a mock Localess API

The packages' unit tests stub `fetch`. These tests run the built packages against a local HTTP server that answers like the Localess API, so
CI checks the integration without a real space, a real token or network access. Three suites go further, outside the build's CI workflow:
the [installed packages](#installed-packages), the [real Localess editor](#in-the-real-localess-editor) and
[schema migrations on a real Localess](#schema-migrations-on-a-real-localess).

```bash
npm run build          # the tests import each package's dist
npm run test:e2e       # type-checks e2e/ and runs every e2e/**/*.test.mts
npm run test:playgrounds  # type-checks, lints and builds every playground against the mock and checks what it outputs
npm run test:browser   # opens the built playgrounds in Chromium (after test:playgrounds; see "In a browser")
npm run test:installed   # installs the packed packages in small apps with pnpm, outside the repository, builds and starts them (needs the network)
npm run test:editor    # opens the built SPA and SSR playgrounds in the editor of a real Localess (needs Docker and the network)
npm run test:platform  # changes schemas from code on a real Localess with content (needs Docker and the network)
npm run playgrounds:types  # writes the playgrounds' localess.d.ts from the mock's schemas
npm run e2e:mock       # starts the mock alone on http://127.0.0.1:4400 (LOCALESS_MOCK_PORT, LOCALESS_MOCK_HOST)
```

## Installed packages

The playgrounds use the packages through workspace links, next to a root `node_modules` that holds everything. That hides what only fails
once a package is installed: `@localess/nuxt` did not declare `h3`, its check stopped `npm install` in a fresh clone, and Nitro printed
warnings about our packages in every build.

`npm run test:installed` (`installed-apps.mts`) does what a user does, for each app in `installed/`: `angular`, `astro`, `next`, `nuxt`,
`svelte-kit`, `tanstack-start` and `vue-spa`. Each is set up as its package's `docs/setup.md` says. `tanstack-start` covers
`@localess/react/vite`, which React Router uses too, `svelte-kit` covers `@localess/svelte/vite`, and `vue-spa` covers `@localess/vue/vite`,
which the Nuxt app does not use. `vue-spa` is the one browser-only app, the others are server-rendered:

1. packs the packages the app needs with `npm pack`, and copies the app to a temporary folder outside the repository;
2. installs it with pnpm, with `hoist: false` (a package reaches only what it declares) and no `LOCALESS_*` variable set, which also runs
   the app's `postinstall`;
3. type-checks it (`next build` and `ng build` do so themselves) and builds it. Any line of the build that names one of our packages fails
   it, except the configuration message;
4. starts it against the mock, and checks that the home page renders its title and rich text. `vue-spa` has no `start` script and skips
   this: its page would need a browser.

`--only nuxt` runs one app, `--verbose` prints every command's output, and `--keep` leaves the temporary folder. To add an app, put it in
`installed/<name>/` with a `build` script, a `start` one unless it is browser-only, a `typecheck` one unless the build checks types, and `*`
as the version of each `@localess/*` package.

It needs the network: the app's other packages are the latest its ranges allow, as in a new project, so a release of Astro, Nuxt or
SvelteKit can break it with no change here. That is why it has a CI workflow of its own, `installed-apps.yml`, with no publishing rights:
those packages never run in the job that publishes to npm. pnpm runs none of their install scripts.

## The mock server

`mock-server/server.mts` exports `startMockServer({ port?, host?, space?, faults?, platformVersion?, minimumCliVersion? })`. It serves the
routes the SDK calls:

| Route                                                                     | Answer                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/cdn/v1/spaces/{spaceId}/links`                                  | Every folder and published document; with `version=draft`, unpublished documents too. `kind`, `parentSlug` and `excludeChildren` filter it                                                                                                                                           |
| `GET /api/cdn/v1/spaces/{spaceId}/contents/slugs/{slug}`                  | The document at that full slug                                                                                                                                                                                                                                                       |
| `GET /api/cdn/v1/spaces/{spaceId}/contents/{id}`                          | The document with that id                                                                                                                                                                                                                                                            |
| `GET /api/cdn/v1/spaces/{spaceId}/translations/{locale}`                  | The translations of that locale                                                                                                                                                                                                                                                      |
| `GET /api/cdn/v1/spaces/{spaceId}/assets/{uri}`, `/original`, `/download` | The asset's bytes; `download` as an attachment. No token, as in Localess                                                                                                                                                                                                             |
| `GET /scripts/sync-v1.js`                                                 | The Visual Editor sync script: a copy of the platform's (below)                                                                                                                                                                                                                      |
| `/api/management/v1/spaces/{spaceId}/…`                                   | The Management API routes `@localess/cli` calls ([below](#the-management-api)), with `X-Localess-Version`: this repository's version, or `platformVersion`. A CLI before 5.4.0 is refused on the schema routes with `426`; `minimumCliVersion` makes every route refuse one below it |
| `GET /__e2e/requests`, `DELETE /__e2e/requests`                           | The requests answered so far, tokens masked; `DELETE` clears them                                                                                                                                                                                                                    |
| `GET`, `POST`, `DELETE /__e2e/faults`                                     | The faults set (below); `POST` adds a JSON array of them, `DELETE` removes them all                                                                                                                                                                                                  |
| `POST /__e2e/reset`                                                       | Undoes every write made through the Management API                                                                                                                                                                                                                                   |
| `GET /__e2e/editor?src={url}`                                             | A stand-in for the Visual Editor's page: the site at `src` in an iframe, the handshake answered, and `window.e2eEditor` (below)                                                                                                                                                      |

The sync script is the platform's own, `packages/visual-editor-sync/src/sync-v1.ts` in the Localess repository, its types stripped, in
[`mock-server/sync-v1.js`](mock-server/sync-v1.js). CI has no checkout of the platform, so the copy is committed; its header names the
commit it came from, and whether the checkout had uncommitted changes to it.
`node scripts/update-sync-script.mjs [path to the platform checkout]` (default `../localess`) writes it again, and `npm run test:scripts`
fails when a checkout next to this repository holds a newer script than the copy.

It behaves the way Localess does where the SDK depends on it, as read from the platform's CDN controllers (the Localess repository,
`apps/server/src/modules/cdn`):

- **Checks, in the platform's order.** An id that is not 1-128 letters, digits, `-` or `_` is a `400` (`Invalid 'spaceId'.`); then a
  `version` other than `published` or `draft` (`400`); then the token's shape, as the platform checks it before any lookup
  (`^(pub|prv|mgt)_[A-Za-z0-9]{38}$`, without its checksum): a value of another shape, or none, is a `401`, and a Management token (`mgt_…`)
  a `401` with a hint naming the Management API; then the token itself: one the mock does not know is a `401`; then its type:
  `version=draft` with the Public token is a `403` whose `details.requiredTypes` is `['preview']`.
- **Tokens.** `pub_E2ePublicToken000000000000000000000000` reads published content and translations;
  `prv_E2ePreviewToken00000000000000000000000` reads drafts as well.
- **Query flags.** `resolveLink`, `resolveReference`, `resolveAsset` and `excludeChildren` are off when absent or `false`, on when bare or
  `true`; any other value is a `400` naming the flag. `kind` must be `document` or `folder`. `excludeChildren` without `parentSlug` lists
  the root level only.
- **The `cv` redirect.** Content, links and translations answer a request without `cv` with a `302` to the same URL with `cv` (the time of
  the latest change: one for all documents of the space, one for the links list, one for the translations, each for published and draft) and
  the query in the platform's order; the SDK's `fetch` follows it, so a read makes two requests.
- **Locales.** `en` (the default), `de`, `ro`, `ru`, `fr` and `es`. An unknown locale, or one a document lacks, gets the default locale's
  data; the answer's `locale` and `Content-Language` header name the locale asked for.
- **Resolving.** `resolveLink`, `resolveReference` and `resolveAsset` fill `links`, `references` and `assets` from the ids in the document's
  data in every locale, and are absent only when not asked for: a map with nothing to resolve is `{}`. Only UUIDs resolve. A published read
  links to folders and published documents only; a reference resolves one level deep, in the same locale, without its own `links` or
  `references`.
- **Errors** have the API's shape, `{ message, status, details? }`: `404` for an unknown slug or id, and for a document never published when
  you read published content. Asset transforms are checked as the platform does (`w` and `h` 1-8192, `q` 1-100, `f`, `fit`), and `/original`
  and `/download` refuse them.
- **CORS**, so an app in a browser can call it: it reflects the request's `Origin` and allowed headers.

### The Management API

`mock-server/management.mts` answers what `@localess/cli` calls, for the space the CDN routes serve, with
`mgt_E2eManagementToken00000000000000000000` in `Authorization: Bearer`:

| Route                                                                                                   | Answer                                                                                |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `GET` (the space itself)                                                                                | Its name, locales and default locale                                                  |
| `GET /schemas`, `POST /schemas`                                                                         | The schemas; a push, which creates and updates, all or nothing                        |
| `GET /schemas/deprecated`                                                                               | What still uses the deprecated schemas, fields and values                             |
| `POST /schemas/left-out`                                                                                | The schemas a push does not have, and what uses each; writes nothing                  |
| `POST /schemas/losses`                                                                                  | What a push would take out of the drafts, per schema; writes nothing                  |
| `GET /translations/keys`, `GET /translations/{locale}`                                                  | Every key; the values stored for one locale, without the default locale's in the gaps |
| `POST /translations/{locale}/create`, `POST /translations/{locale}/update`, `POST /translations/delete` | New keys, changed values, deleted keys; what was not written is in `skipped`          |

**What a write may hold is decided by the platform's own code**, not by a copy written here:
[`mock-server/platform-rules.mjs`](mock-server/platform-rules.mjs) is a bundle of its request schemas and its push plan (`zSchemaPush`,
`planSchemaPush`, `fieldLosses`, …), so the mock refuses what Localess refuses, in the same words. It is committed for the same reason as
the sync script; `node scripts/update-platform-rules.mjs [path to the platform checkout]` writes it again, and `npm run test:scripts` fails
when a checkout next to this repository holds newer rules.

A body of more than 100,000 values (every text, number, list and object in it counts as one) is a `413` before the token is checked, as in
Localess 5.3.0.

Writes change the running mock, never the fixtures: a pull reads a push back, and new translations are in the CDN's drafts at once, but not
in what is published, as in Localess. `reset()` and `POST /__e2e/reset` undo them. The API sends no CORS headers, so no web page can call
it. Not covered: the `open-api` route and the limit on a request's size.

To try the CLI by hand, start `npm run e2e:mock` and set the credentials it prints:

```bash
export LOCALESS_ORIGIN=http://127.0.0.1:4400 LOCALESS_SPACE=e2e-space LOCALESS_TOKEN=mgt_E2eManagementToken00000000000000000000
npx @localess/cli schema pull
```

### Faults

A fault makes the mock fail the API requests it matches, to check what the SDK and the apps do when Localess fails. It matches the path
after `/api/cdn/v1/spaces/{spaceId}/` (or, with `api: 'management'`, after `/api/management/v1/spaces/{spaceId}/`) exactly (`links`,
`translations/de`, `contents/slugs/blog/hello-world`), and the `locale` query parameter when it names one; `times` limits it to the first N
matching requests. It then does one of three things:

- `{ status, retryAfter? }` answers that status in the API's error shape (`503` is `UNAVAILABLE`, `429` `RESOURCE_EXHAUSTED`, …), with a
  `Retry-After` in seconds when given;
- `{ drop: true }` closes the connection without an answer;
- `{ delayMs }` answers normally, that much later.

Set them with `startMockServer({ faults })` or `addFaults(...)` in a test, or `POST /__e2e/faults` from another process; `clearFaults()` and
`DELETE /__e2e/faults` remove them. A request a fault failed is recorded with `fault: true` (a dropped one with status `0`), so the checks
for a `5xx` from the mock skip the failures they asked for.

## Fixtures

Hand-written, in `mock-server/fixtures/`, and type-checked against `@localess/model`: a model change that the fixtures no longer match fails
`npm run test:e2e`. The id `e2e-space` and its three tokens are made up. Document, folder and asset ids are UUIDs, as Localess gives them
(`fixtures/ids.mts`); a block's `_id` stays readable (`e2e-home-page`).

| Fixture                                                                                                                   | What it covers                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `home` (`fixtures/home.mts`)                                                                                              | The page every playground renders (`Page` with `Button`s and rich text), published in all six locales, with a draft whose title ends in ` (draft)`                                                                                 |
| `blog`, `blog/archive` (`fixtures/blog.mts`)                                                                              | Folders, for the `links` filters                                                                                                                                                                                                   |
| `blog/hello-world`                                                                                                        | An asset, a content link, a URL link and a reference to Home; English and German only                                                                                                                                              |
| `blog/archive/first-post`                                                                                                 | A slug two levels deep                                                                                                                                                                                                             |
| `blog/upcoming`                                                                                                           | A draft that was never published                                                                                                                                                                                                   |
| `components` (`fixtures/components.mts`)                                                                                  | A `Page` whose `blocks` test component registration: `teaser-card` (served by a `TeaserCard` file in a `componentsDir`), `NewBlock` (no component anywhere), and the Nuxt cases `ClientNote`, `Chart` and `RichText`; English only |
| `fields/plain`, `fields/translated` (`fixtures/fields.mts`)                                                               | The platform's "Contents (all fields)" test template: one field of every kind (`fieldsplain`, nothing translatable; `fieldsi18n`, a value per locale in `en`, `de` and `fr`), with `card` and `cardplain` blocks                   |
| `targets`, `targets/alpha`, `beta`, `gamma`                                                                               | What those fields link to and reference, a title per locale                                                                                                                                                                        |
| `targets/delta`                                                                                                           | A `targetref` referencing Gamma, which a reference to Delta leaves unresolved                                                                                                                                                      |
| `targets/draft-only`                                                                                                      | Never published, so a published read resolves no link or reference to it                                                                                                                                                           |
| `nested`                                                                                                                  | A `nestedpage` holding `level1` to `level5`, each in the previous one's `child`                                                                                                                                                    |
| `rich-text`                                                                                                               | A `rich-text-page` holding the rich text and the markdown of `fields/plain`, for the page that renders them in every way                                                                                                           |
| `fields/edge-cases`                                                                                                       | `edgecases`: link, reference and asset fields pointing to a folder, an unpublished or a deleted document, or a deleted asset. Its empty fields are left out, as Localess serves them now                                           |
| `fields/edge-cases-legacy`                                                                                                | The same, as published before Localess left empty fields out: an empty link, reference or asset is an object whose `uri` is missing (never touched) or `null` (cleared)                                                            |
| The hero, `red` (64×48 PNG), `blue` (32×32 JPEG) and `readme` (text) assets (`fixtures/space.mts`, `fixtures/fields.mts`) | Asset bytes and metadata                                                                                                                                                                                                           |
| Translations (`fixtures/space.mts`)                                                                                       | `car`, `hello` and `simple`, and the names of the playgrounds' locales for their header (`locale.<id>`, `localeNames`), in all six locales; the draft adds `draftOnly` and ` (draft)` to each name                                 |

Home's text comes from the Localess demo space. Add a fixture when a test needs a case these don't cover.

`fixtures/schema-exports.mts` holds the schemas of all these documents as the Management API exports them, the platform template's included.
`mock-server/server.test.mts` checks every document against them (a field its schema lacks, a block a field does not allow, a value no enum
has), so a content fixture and its schema can't drift apart. After changing a schema, run `npm run playgrounds:types`: it writes every
playground's `localess.d.ts` with `localess type generate` against the mock (`playground-types.mts`; it needs `npm run build:cli`).

## The playgrounds

Every playground under `playgrounds/` is configured with the mock's values (`http://127.0.0.1:4400`, `e2e-space`,
`pub_E2ePublicToken000000000000000000000000`, or `prv_E2ePreviewToken00000000000000000000000` where only the server reads it), so
`npm run e2e:mock` must be running before you start or build one. The static playgrounds prerender every published document of the fixtures
in all six locales; the browser-only apps (`vue-spa`, `nuxt-spa`, `svelte-kit-spa`, `svelte-spa`, `react-spa`, `next-spa`,
`react-router-spa`, `tanstack-start-spa`, `angular-spa`, `analog-spa`) read them in the browser with
`pub_E2ePublicToken000000000000000000000000`. To try a playground against a real space, replace `origin`, `spaceId` and `token` in its
config locally, without committing them.

## Building the playgrounds

`npm run test:playgrounds` (`build-playgrounds.mts`) starts the mock on port 4400 itself, so stop `npm run e2e:mock` first. It then builds
each playground with `npm run build`, one after another, and checks:

- **The types.** Before the build, `npm run typecheck` passes, with the checker each framework documents, templates included:
  `react-router typegen && tsc`, `tsc --noEmit` (TanStack Start), `nuxt typecheck` (`vue-tsc`), `vue-tsc --build` (`vue-spa`), `tsc -b`
  (`react-spa`), `svelte-kit sync && svelte-check`, `svelte-check && tsc` (`svelte-spa`), `astro check` (`@astrojs/check`) and
  `ngc --noEmit` (Analog, whose build skips the types). `next build` and `ng build` type-check themselves, so the Next.js and Angular CLI
  playgrounds are marked `typesCheckedByBuild` in `playgrounds.mts` and have no script; any other playground without one fails. A playground
  whose types fail is not built. This is what catches a change to a package's types that breaks an app using it, which their builds alone
  would not notice.
- **The generated types.** Its `localess.d.ts` is what `localess type generate` writes for the fixtures; `npm run playgrounds:types` writes
  it again.
- **The lint.** The playgrounds whose framework template ships a lint setup run it before the build, as `lint` in `playgrounds.mts` lists:
  ESLint (`npm run lint`) in `next-ssr`, `next-ssg`, `next-spa`, `tanstack-start-ssr`, `tanstack-start-ssg` and `tanstack-start-spa`, oxlint
  then ESLint in `vue-spa`, oxlint in `react-spa`, and Prettier (`npm run check`) in the TanStack Start ones, whose `.prettierignore` leaves
  out the generated `routeTree.gen.ts` and `localess.d.ts`. A lint failure fails the playground, but it is still built and checked.
- **The build.** It exits with `0`, and the mock answered no request with `401`, `403` or a `5xx`.
- **No token leak.** No file a browser can load may contain a token: the client output of each playground, and the prerendered HTML and RSC
  payloads Next.js serves from `.next/server/app`, for a Public, Preview or Management token (`pub_`, `prv_` or `mgt_` followed by 38
  letters or digits), the fixture's or any other. Only the browser-only apps, which read Localess in the browser, may hold a Public token,
  `pub_E2ePublicToken000000000000000000000000`, and no other. Files only the server runs use `prv_E2ePreviewToken00000000000000000000000`,
  such as the `localess.ts` or `localess.server.ts` of the React and SvelteKit playgrounds and Angular's `app.config.server.ts`, so a file
  that reaches the browser by mistake fails here.
- **The pages.** The eight static playgrounds prerendered Home, `blog/hello-world` and `blog/archive/first-post` under each locale, with the
  locale's text (Home's title, its rich text, `data-ll-id`; the blog posts fall back to English where they have no translation). No draft
  text, and no page for `blog/upcoming`.
- **The URLs.** Every page is under a locale, `/<locale>/<slug>`: `/` is a meta refresh to `/en`, the space's default locale, with no
  content of its own; `/<locale>` alone is that locale's Home, as the header's locale links lead there; no page is prerendered without a
  locale (`home`, `blog/hello-world`, `fields/plain`); and a content link carries the page's locale (`/de/targets/alpha`).
- **The header.** On every page checked, the nav names each locale (`data-e2e="locale-<id>"`) in the page's locale, from the space's
  translations, which the layout fetched for the URL's locale. In `angular-ssg` and `analog-ssg`, each page also carries those translations
  in Angular's `TransferState` (`<script id="ng-state">`), and no other locale's, so the browser does not fetch them again.
- **The components.** The same playgrounds prerendered the `components` page. Those with a `componentsDir` (`react-router-ssg`,
  `tanstack-start-ssg`, `nuxt-ssg`, `svelte-kit-ssg`, `astro-ssg`) render `teaser-card` with their `TeaserCard` component; the others
  register `Page` and `Button` only. A block with no component shows the "No component for schema" message with its schema name and
  `data-ll-*` attributes; in `react-router-ssr`, `nuxt-ssr` and `astro-ssr`, which set `fallbackComponent`, it shows that component instead,
  with the block's `data-ll-*` attributes, and never the message; in `tanstack-start-ssg` and `angular-ssg`, which set it to `false`, it
  shows nothing, neither the message nor the schema name. `nuxt-ssg` also renders `ClientNote.client.vue` as an empty placeholder that keeps
  its `data-ll-*` attributes, skips `Chart.server.vue`, and keeps the SDK's `<LocalessRichText>` next to its own `RichText.vue`; the three
  Nuxt builds must print the warning about `Chart.server.vue`. Those three, the two Astro builds, the six builds with
  `@localess/react/vite`, `vue-spa`, `svelte-kit-ssg`, `svelte-kit-spa` and `svelte-spa` must print the configuration message with their
  components counted (`10 set by hand`).
- **Rich text and markdown.** `fixtures/rich-text.mts` holds a rich text with every node and mark, its images as assets of the space (Home
  and `fields/plain` show it), and a markdown with every construct `parseMarkdownToRichText` supports (`fields/plain`), which the
  playgrounds parse and show with their `LocalessRichText`. Each page must hold their whole HTML as `renderRichTextToHtml` gives it,
  comments and equivalent spellings aside. Both also hold a `javascript:` link, and the markdown raw HTML: both must show as text.
- **Every way to change rich text and markdown.** The `rich-text` page shows one rich text and one markdown, each with every node and mark
  it can hold, in five renderings: the default elements, a component for every node and mark (`everyElement`), attributes on every element
  (`everyAttribute`), a component for `text`, and the site's own overrides (`SiteRichText`). `rich-text-variants.mts` holds the same
  overrides as strings for `renderRichTextToHtml`, and each page must hold the whole HTML it gives for the first four: change an override
  there and in every playground. In the fifth, every link to another site must be a `leave-link`, the trusted and the internal one a
  `site-link`, each code block shows its language, and the headings have an anchor. `npm run test:browser` compares the first four again
  once hydrated and after live edits, and clicks the links of the fifth: one to another site opens a dialog, and only its "Continue" opens
  the site, in a new tab.
- **The field kinds.** The same playgrounds prerendered `fields/plain`, `fields/translated`, `nested`, `fields/edge-cases`,
  `fields/edge-cases-legacy` and the four targets in every locale. Each playground has the same components, written for its framework, which
  mark what they show with `data-e2e="<name>"`; the check reads each marked element's text, or its `href`, `src` or `data-url`, and compares
  it with what the fixtures give: every field kind, a link's `href`, the titles of the references, the asset URL and names, the locale a
  nested block receives, five nested levels, and the edge cases (`#` for an empty link, left out or of either type, `/<locale>/not-found`
  for a link to an unpublished or deleted document, `''` for the URL of an empty asset field, `none` for what does not resolve, and Delta's
  own reference left unresolved). The playgrounds fetch content with `resolveLink`, `resolveReference` and `resolveAsset`. One component
  serves several schemas through each framework's registry: `components` entries next to `componentsDir` (paths relative to it), or a
  hand-written map. `tanstack-start-ssg` and `nuxt-ssg` prerender the pages they list and do not follow links, since the edge cases link to
  pages that do not exist.

- **The SSR servers.** After its build, each of the eight SSR playgrounds (`next-ssr`, `react-router-ssr`, `tanstack-start-ssr`, `nuxt-ssr`,
  `svelte-kit-ssr`, `astro-ssr`, `angular-ssr`, `analog-ssr`) is started on a free port with its own server, the one you would deploy
  (`next start`, `react-router-serve`, `vite preview` for TanStack Start and SvelteKit, the built Node.js entry of the others), and asked
  for every page the static builds prerender. Each must answer `200` and pass the same page checks, `ng-state` included for `angular-ssr`
  and `analog-ssr`. `/` must answer a redirect (`301`, `302`, `303`, `307` or `308`) to `/en`; a path without a locale (`/home`,
  `/blog/hello-world`, `/fields/plain`), an unknown slug (`/en/does-not-exist`) and an unpublished document (`/en/blog/upcoming`) must
  answer `404`. No answer may contain a token the playground's browser must not hold, and the mock must answer none of the server's requests
  with `401`, `403` or a `5xx`. The server is stopped afterwards, its whole process group, also when the script fails or is interrupted.
- **An API route as the server's first request** (`endpoints` in `playgrounds.mts`: `astro-ssr`'s `/api/home.json`): it fetches content and
  builds an asset's address before any page is rendered, so nothing it uses may be set up by a page.
- **The SSR servers while Localess fails**, before any page is in their cache: with Localess answering `503` to every read of
  `de/blog/hello-world`, the page answers a `5xx` (not `200`, and not `404`, which would tell crawlers it is gone) after the client's three
  attempts, and `200` as soon as Localess is back, so the failure was not kept; after a single `503` for `fr/home`, it answers `200`, since
  the client retried. No error page may contain such a token.
- **The preview deployment** (`preview` in `playgrounds.mts`: `next-ssr`, `react-router-ssr`, `tanstack-start-ssr`, `nuxt-ssr`,
  `svelte-kit-ssr`, `astro-ssr`, `angular-ssr`, `analog-ssr`): the server of the same build is started again with the variables its
  `preview` lists, `LOCALESS_PREVIEW=true`, or Nuxt's own `NUXT_LOCALESS_VERSION=draft` and `NUXT_LOCALESS_CACHE_TTL=false`, and asked for
  every page. The harness passes no other variable of these names on. Each must show its draft: the draft titles and translations,
  `blog/upcoming` and `targets/draft-only`, which were never published, and a link and a reference to the latter that resolve. Every read
  must ask for `version=draft`, a page asked for again must be read again, since an editor who reloads expects what was just saved, and no
  answer may contain a token the browser must not hold.
- **The preview build** of the eight static playgrounds (`preview` too, `LOCALESS_PREVIEW=true`): a static site shows drafts only in a build
  of its own, so each is built that way first, and the normal build follows, which leaves the published output on disk. The files must hold
  the drafts of every page, with `blog/upcoming` and `targets/draft-only` under every locale, every read must ask for `version=draft`, and
  no file a browser loads may contain a token.
- **Outage builds** (`--faults`, which CI passes): before its normal build, each static playground is built while Localess answers `503` to
  every read of `de/blog/hello-world`, and the build must fail, after the client's three attempts: a site published without that page, or
  with an empty or error page in its place, is the outcome to rule out. The normal build follows, so the output left on disk is the good
  one.
- **The browser-only apps** (`spa` in `playgrounds.mts`: `vue-spa`, `nuxt-spa`, `svelte-kit-spa`, `svelte-spa`, `react-spa`, `next-spa`,
  `react-router-spa`, `tanstack-start-spa`, `angular-spa`, `analog-spa`): the build reads nothing from Localess (the mock records no
  request), so an outage cannot break it and `--faults` has nothing to build; the fallback file every path is answered with (`index.html`,
  `200.html` for SvelteKit and Nuxt, or `_shell.html` for TanStack Start) is there; and a file of the output holds
  `pub_E2ePublicToken000000000000000000000000`, which the browser reads with. Their pages exist only in the browser, so
  `npm run test:browser` checks them.

Before each build it deletes the output it checks (all of `.next` for the Next.js playgrounds, whose fetch cache would otherwise skip the
mock). A failed build prints the last 60 lines of its output; a server that does not answer within 30 seconds, or a served page that fails a
check, prints the server's last lines.

```bash
npm run test:playgrounds -- --only nuxt-ssr,astro-ssg   # some playgrounds only
npm run test:playgrounds -- --no-build                 # check the output already there
npm run test:playgrounds -- --no-serve                 # build and check files only, no SSR server
npm run test:playgrounds -- --no-typecheck             # skip the type checks
npm run test:playgrounds -- --no-lint                  # skip the lint scripts
npm run test:playgrounds -- --faults                   # also build each static playground during an outage
npm run test:playgrounds -- --verbose                  # stream every build's and server's output
```

## In a browser

`npm run test:browser` runs [Playwright](https://playwright.dev) with [`browser/playwright.config.mts`](browser/playwright.config.mts) on
the playgrounds `npm run test:playgrounds` built, in Chromium only. It needs those builds and a browser:

```bash
npx playwright install chromium   # once
npm run test:playgrounds          # builds what the browser opens
npm run test:browser
npm run test:browser -- --project nuxt astro   # some playgrounds only
npm run test:browser -- -g "Visual Editor"     # some tests only
```

Each playground is a Playwright project, served the way it is deployed: an SSR one by its own server, a static one by
[`static-server.mts`](static-server.mts), which answers like a static host (`/a` is `a`, `a.html` or `a/index.html`, anything else the
build's `404.html` with `404`), and a browser-only app by the same server as an SPA host does, with its fallback file and `200` for any path
it has no file for. They listen on their own ports from 4600, in the order of [`playgrounds.mts`](playgrounds.mts), and the mock on 4400, so
all of them run in parallel. Each SSR playground with a `preview` has a second project, `angular-ssr-preview` for one: its preview
deployment, on a port after those, which runs [`browser/preview.spec.mts`](browser/preview.spec.mts) alone. Locally an already running mock
is reused; in CI the run starts its own.

[`browser/pages.spec.mts`](browser/pages.spec.mts):

- **Hydration**: `/de/home` and `/de/fields/plain` show their content and read nothing from Localess in the browser, with no console error,
  no request carrying a Preview token, and no load of the sync script outside the Visual Editor. The browser-only apps skip it: they read
  every page in the browser.
- **A hydrated component in Astro** (`astro-ssr`): a React component on `/richtext-test` builds an asset's address with `resolveAsset()` on
  the server, and another in the browser on a click.
- **Rich text and markdown**: once hydrated, the elements showing them on `/de/fields/plain` and `/de/home` hold exactly the expected HTML,
  and no script in the content ran.
- **Images**: the asset field's `<img>` loads from the mock at the fixture's size.
- **Switching locale**: from `/de/home`, the header's link to French opens `/fr` with the French Home and every locale named in French,
  through the framework's router (Astro aside), with no console error. Only a browser-only app reads Localess on the way.
- **Translations failing in the browser**, in the browser-only apps: with the browser's reads of the French translations answering `503`,
  switching to French still opens the French page. It names each locale in French once the client's retries succeed or, after it gives up,
  by the English name built into the playground; only the failed requests and the client's log of them reach the console.
- **Client-side navigation**: a content link opens the linked page in the same locale through the framework's router, without a full page
  load (Astro, a multi-page site, aside). Only a browser-only app reads Localess on the way: the others get the page from their own server
  or build.
- **Localess failing in the browser**, in the browser-only apps: the browser's reads of the linked page answer `503` or `404` from
  `page.route`, so the failure stays in the test's page while the other tests share the mock. On a `503` the app shows its message that
  Localess is down (`data-e2e="error"`), after the client's three attempts and without a full page load, and on a `404` its missing page
  (`data-e2e="not-found"`); never one for the other.
- **The next page in Angular and Analog**, whose browser reads its data from the page itself: a click requests the linked page once, for its
  content and its translations. When the site answers that request with `500`, or cannot be reached, the page is loaded in full; on a `404`
  it is empty, with no uncaught error.
- **A Preview token in a browser-only app**: given one in place of its Public token, the app stops with the SDK's error and reads nothing.
- **The browser-only apps** only: every page the harness checks for the other playgrounds, under each locale, passes the same checks
  ([`page-checks.mts`](page-checks.mts)) on the DOM the browser rendered, read with `pub_E2ePublicToken000000000000000000000000` alone, with
  no console error and no load of the sync script; `/` goes to `/en`; each path with no page (`/home`, `/blog/hello-world`, `/fields/plain`,
  `/en/does-not-exist`, `/en/blog/upcoming`), loaded directly, shows the missing page; and a first load while Localess answers `503` shows
  the message that it is down, then the page once it is back.

[`browser/preview.spec.mts`](browser/preview.spec.mts) clicks through each preview deployment: the header's link to another locale, the back
button, and a content link to `targets/draft-only`, which was never published, each show the draft, without a full page load (Astro aside).
The browser reads nothing from Localess on the way, as it has no token for drafts, and no request carries the Preview token.

[`browser/visual-editor.spec.mts`](browser/visual-editor.spec.mts) opens the mock's `/__e2e/editor?src=` with `/de/fields/translated`: the
site in an iframe of a page on another origin, as the Visual Editor shows it (and a secure context, which TanStack Start's static server
functions need). The page runs the platform's sync script, and talks to the editor stand-in with `postMessage` only. Like the editor, the
stand-in takes a message only from the iframe's window (or, for an `unload`, which the browser delivers once the page that sent it is gone,
a `null` source) and the site's origin, with `owner: 'LOCALESS'`, and answers `ping` with `pong`; `window.e2eEditor` holds the messages it
took (`messages`), whether the page is `connected` (from a `ping` to an `unload`), and `send(event)`, which posts an editor event to the
page. The tests check that:

- the document, a block and a field carry `data-ll-id`, `data-ll-schema` and `data-ll-field`;
- the page pings once, with protocol `1`, its SDK and version as `sdk` (such as `@localess/react@5.4.0`), and the mock as `scriptOrigin`,
  and reports its top-level blocks, the document among them;
- once connected, every block and field has the script's dashed outline, and the script's styles are added once;
- the mouse over a field sends `hoverSchema` for its block, then for the field, and outlines it in full; leaving sends `leaveSchema` for
  both;
- a click sends `selectSchema` for the innermost block or field, and a click on a link in a block does not follow it;
- where a block with no component shows a fallback component or the message, a click on it selects that block;
- the editor's `hoverSchema` and `enterSchema` highlight and select a block or field, which stay through an edit of it; `leaveSchema` and
  entering the root clear them;
- a selected block shows the actions its place in the edited document allows (move up or down in a list, duplicate, delete; delete only in a
  single field; none for the root), and a click on one sends `blockAction`, a delete only on its confirming second click (that every action
  is sent from every position is the platform's own test, `sync-v1.test.mjs`);
- after a block action, the page renders the document the editor sends back, as the editor would after applying it: a card moved down and up
  again, each card showing its own content and the moved one still selected, with the toolbar of its new place; a duplicated card, the copy
  after the original, hooked and selectable; a removed card and a removed single block, the selection cleared;
- a reload of the page tells the editor with `unload`, then pings again, reports its blocks and hooks them;
- an `input` and a `change` event update the page without reloading it, an event for another document changes nothing, and a block an edit
  adds is hooked, so a click on it selects it;
- an edit that points a link, a reference and an image to targets the page did not fetch shows them from the maps the event carries, the
  image with its exact address and metadata, and loaded; they stay through an edit without maps. The fields page fetches the targets of
  every locale, so the test first checks that the new ones (`targets/delta`, `targets/draft-only`, the `hero` image) are not among them;
- a link changed to another site opens in a new tab, and a cleared link, reference and image disappear, then come back when put back;
- a block type the page has never shown renders when an edit adds it, without a reload, and a click on it selects it: a `Button` on the
  `components` page, whose component file the playgrounds marked `lazyComponents` in `playgrounds.mts` (Angular and Analog, which register
  with `import()`) load only then; and `teaser-card` and `NewBlock` on Home, each by its component, the fallback component or the message,
  or hidden where `fallbackComponent` is `false`;
- an edit the editor sent for Home before the page showing it was reached by client-side navigation (the header's locale link) shows as soon
  as that page opens, and the page reports its new blocks (Astro, which loads every page in full, aside);
- on `save`, `publish` and `unpublish`, the page does what its framework does, as `saveEvents` in `playgrounds.mts` records: `keep` (the
  default) goes on showing the edit, `render` (`next-ssr`) renders the page again from Localess in place, `reload` (`astro-ssr`,
  `astro-ssg`) reloads it, telling the editor with `unload`, then connects again;
- a playground marked `liveEditing: 'reload'` in `playgrounds.mts` (`astro-ssg`: Astro's `enableSync` under static output, whose pages
  render at build time only) loads the sync script, so the editor can select blocks, but changes nothing on `input` and `change`, and
  reloads on `save`, `publish` and `unpublish`; the tests check that instead of the edits;
- every other playground live-edits, the static builds in the browser as their SSR twins do. A playground marked `liveEditing: false` would
  load no sync script and skip the tests that need it; none is today.

A failed test keeps a trace and a screenshot in `browser/.results/` (`npx playwright show-trace <trace.zip>`); CI uploads them.

## In the real Localess editor

The tests above play the editor with a small stand-in page, and the platform's own tests play the site with one. So a change in what the
editor sends could break every site with both suites green. `npm run test:editor` puts the two together: it runs
[Playwright](https://playwright.dev) with [`editor/playwright.config.mts`](editor/playwright.config.mts) on the browser-only and the
server-rendered playgrounds (`spa` or `serve` in [`playgrounds.mts`](playgrounds.mts)), each in the Visual Editor of a real Localess.

```bash
npm run test:playgrounds   # builds the apps
docker pull ghcr.io/localess/localess:dev   # gets the platform's newest build; without it, Docker uses the one it has
npm run test:editor
npm run test:editor -- --project vue-spa next-ssr   # some apps only
LOCALESS_IMAGE=ghcr.io/localess/localess:5.0.0 npm run test:editor   # another version of the platform
```

It needs Docker, and no account: the platform's image is public and holds its own database. The run starts it on `http://localhost:4700` as
the container `localess-e2e`, prints its version, and removes it with its data at the end. After a run that was killed,
`docker rm -f localess-e2e` removes it.

Each test has a space of its own, made from the platform's "Contents (all fields)" template, the one `fixtures/fields.mts` copies, with
every document published. It also has its own copy of the app, on a port from 4710. A build holds its origin, space and token as they were
written, so [`editor/site.mts`](editor/site.mts) replaces the mock's with the space's, and fails when a build does not hold them. A
browser-only app gets the Public token. A server-rendered one gets the Preview token and starts its own server in its preview mode, as the
deployment editors open. The tests use the editor's own form and check that:

- what is typed shows on the page before it is saved, and a click on the page selects the field in the form;
- a link and an image picked in the form show on the page at once, although it never fetched them;
- the toolbar on the page moves a block, and a block added in the form shows on the page and is edited there;
- a saved draft stays on the page, and shows again when the editor opens again, although a browser-only app reads published content only;
- the site logs no error, and no request of the browser carries the Preview token.

CI runs it in `platform.yml` on every push to `main` and `dev`, and every night on `dev`, always with the platform's newest `dev` image. So
a change in the platform can fail it with no change here: the first line of the run names the platform's version and build time. A failed
test keeps a trace and a screenshot in `editor/.results/`.

The static playgrounds are not in it: their pages hold the mock's content, so each space would need a build of its own.

## Tests

| File                          | What it checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `client.test.mts`             | `@localess/client` against the mock: links and their filters, content by slug and id, locales, resolving, drafts, the `401`/`403`/`404` errors, translations, asset URLs, the SDK's request headers; every field kind per locale, the resolution rules, the `cv` redirect and the query rules                                                                                                                                                                                        |
| `resilience.test.mts`         | `@localess/client` against a failing mock: a `503` retried (through the `cv` redirect) or given up after three attempts, `Retry-After`, no retry for `400`/`401`/`403`/`404`, a dropped connection, a timeout, no failure cached, no token in any error                                                                                                                                                                                                                              |
| `cli.test.mts`                | The built `localess` command against the mock's Management API: login and logout, the platform version check, retries; `schema pull` → `diff` → `push` → `pull`; pushes refused by the CLI in the platform's words, and by `validate()` whenever the platform refuses them; the schema playground, type-checked and pushed into an empty space; `type generate`, whose types the content fixtures fit; `translation pull`, `diff` and every kind of `push`, seen in the CDN's drafts |
| `mock-server/server.test.mts` | What only the mock does: CORS preflight, the request log, unknown routes, faults and their route, the editor stand-in, the sync script, the Management API's token, errors and reset; the content fixtures against the schema fixtures                                                                                                                                                                                                                                               |

Tests use `node:test` and run as TypeScript directly (Node 24 strips the types), so code here uses only erasable syntax: no `enum`, no
parameter properties.

## Schema migrations on a real Localess

The mock answers what one push loses. Whether a website keeps its content through a whole migration takes documents that are written,
published and read again. `npm run test:platform` ([`platform/schema-migrations.mts`](platform/schema-migrations.mts)) does that with the
built `localess` command and a real Localess, 5.4.0 or later:

```bash
npm run build
npm run test:platform
docker build -t localess:local ../localess && LOCALESS_IMAGE=localess:local npm run test:platform   # a checkout of the platform
```

Like the editor's suite, it needs Docker, and starts the image on `http://localhost:4700` as the container `localess-e2e`, so the two can't
run at once. Each test has a space of its own, in English and German, and checks the exit code, what the CLI prints, what Localess stored
and what the website gets:

| Migration                              | Must hold                                                                                                                                                                                       |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A field is renamed in code             | Refused while a document holds it, translations included. With both fields, the old one `deprecated`, the website keeps it until the content is moved; then its removal passes with no question |
| An enum value and a block are replaced | The same, and the app deletes the block's schema once neither a document nor a field uses it                                                                                                    |
| A page's schema is retired             | Its documents can still be edited and published; none can be created                                                                                                                            |
| The schemas are made in the app        | `type generate` and `schema pull` name what is deprecated, and a push of the pulled files changes nothing                                                                                       |
| A colleague adds a field in the app    | A push of older code does not take its content away                                                                                                                                             |
| Staging, then production               | Each space is judged by its own content: the same code passes one and is refused by the other                                                                                                   |
| `--accept-data-loss`                   | Accepts the loss, which the website sees at the document's next publish                                                                                                                         |
| `translatable` goes off and on again   | Both are refused unasked: the first takes the translations off the website, the second brings old ones back                                                                                     |
| `@localess/cli` 5.1.0                  | Is refused on every schema command and `type generate`, with the command to update; the schemas keep `deprecated`; translations work                                                            |

It then starts Localess 5.3.0 (`localess-e2e-old`, port 4710): this CLI stops there on every schema command and `type generate`, and changes
nothing; translations work.

CI runs it in `platform.yml`, beside the editor's suite, on `main`, `dev` and every night. Not on pull requests: the platform's `dev` image
may not have the feature yet that a pull request here goes with, so merge the platform's first.
