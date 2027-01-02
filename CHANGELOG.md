# Changelog

All notable changes to the Localess JavaScript/TypeScript SDKs (`@localess/model`, `@localess/client`, `@localess/richtext`,
`@localess/live-preview`, `@localess/schema`, `@localess/react`, `@localess/angular`, `@localess/vue`, `@localess/nuxt`, `@localess/svelte`,
`@localess/astro`, `@localess/cli`) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project follows lockstep
[Semantic Versioning](https://semver.org/) — all packages share the same version number.

> This file was reconstructed from git history on 2026-08-09, the first time a changelog was introduced into the project. Entries are
> grouped by the version-bump commits already present in history; purely internal commits (CI tweaks, formatting, the Next.js example app
> under `apps/`) are generally omitted unless they affect consumers.

## [5.4.0] - 2027-01-02

The version number follows [Localess 5.4.0](https://github.com/localess/localess/releases): there is no 5.2.0 or 5.3.0 of the SDK. The SDKs
still work with Localess 5.0.0 and later.

### Breaking

- **`@localess/cli`: `schema pull`, `schema diff`, `schema push` and `type generate` need Localess 5.4.0**, and stop on an older one before
  anything is sent. `login` and the `translation` commands still work with 5.0.0. An older Localess would drop `deprecated`, and can't say
  what a push takes off the website.
- **Localess 5.4.0 refuses these four commands of an older CLI**, and says how to update it: its push would take `deprecated` marks set in
  the app off without a word. **Update `@localess/cli` and Localess together**, in every project and pipeline.
- **`@localess/cli`: a `schema push` that takes content off the website stops in a pipeline** (below); `--accept-data-loss` pushes it.
- **`@localess/cli`: `translation push --type update-existing` and `delete-missing-key` no longer take their answer from a pipe** (below):
  use `--yes`.
- **`@localess/schema`: `validate()` refuses spaces around a `displayName`** (below).
- **`@localess/schema`: a field takes only the properties of its kind** (below): code with another one, such as `maxValues` on an `asset`,
  no longer compiles, and `schema validate` and `schema push` stop on it, also without a type check. Remove it: Localess always ignored it.

### Added

- **`deprecated: true` and `deprecatedDescription`** on fields, `root` and `node` schemas, enums and enum values, in `@localess/schema` and
  `@localess/model` (Localess 5.4.0 and later), for what is on its way out while its content is moved. It works as before where it is used,
  and editors are not offered it for new use.
  - `deprecatedDescription` without `deprecated: true` beside it is a type error of `defineField`, `defineSchema` and `defineEnum`.
  - A deprecated field can't be `required`: both together are a type error, an error of `validate()` (`field/deprecated-required`), and
    refused by Localess. Its inferred type is optional, and so is that of a field only deprecated schemas or values could fill.
  - `type generate` adds `@deprecated` with the message; `schema pull`, `diff` and `push` carry both properties.
  - `schema diff` lists what still uses each deprecated schema, field and value, and says when it can be deleted.
  - `validate()` reports a message over 250 characters (`schema/`, `enum/` and `field/deprecated-description-too-long`), and warns about one
    without `deprecated: true` (`…/not-deprecated`) and about a field only deprecated ones could fill (`field/only-deprecated`).
- **`@localess/cli`: `schema push --delete-schemas-not-in-code`** deletes the schemas that are in the space, not in the code, and that
  nothing uses. A `deprecated` one goes without a question; for any other it asks, and keeps it in a pipeline. A schema in use is never
  deleted, whatever the options; what is kept is listed and does not fail the push. `--dry-run` shows what would go.
- **Limits for lists and dates**, in `@localess/schema` and `@localess/model` (Localess 5.4.0 and later): `minValues` and `maxValues` on
  `references`, `assets` and `schemas`, as `options` has them, and `minDate` and `maxDate` on `date` and `datetime`, in the field's own
  format (`2026-01-31`, `2026-01-31T09:00`). The editor checks them when a document is saved; no stored document changes. `schema pull`,
  `diff` and `push` carry them, and `validate()` refuses a limit that is no date, or an earliest date after the latest
  (`field/invalid-range`).
- **`@localess/model`: a type for each pair of limits**, part of the field kinds that have them: `SchemaFieldLengthLimits`,
  `SchemaFieldNumberLimits`, `SchemaFieldDateLimits` and `SchemaFieldEntryLimits`.
- **`@localess/live-preview`: the `enterSchema` event has `readOnly`**, `true` when the person in the Visual Editor can only view the
  document (Localess 5.2.0 and later). The framework packages export the same type.

### Changed

- **`@localess/cli`: `schema push` asks before content leaves the website.** It lists what documents hold in fields the push deletes,
  renames or changes to a kind that can't take the value, in blocks a field no longer allows, in options an enum no longer has, and in
  translations of a field that is no longer translatable; and apart from them the values that stay but no longer fit their field's new kind,
  and old translations that come back when a field is translatable again. `--accept-data-loss` pushes without asking. **A pipeline without
  it now stops on such a push**, with exit code `1`, **and so does `--dry-run`**; a push that loses nothing runs as before.
- **`@localess/cli`: `schema push` and `schema diff` say what still uses each schema that is not in the code**, and what to do about it.
  Before, only their number was printed.
- **`@localess/cli`: a field that changes its kind is listed with both kinds** ("changes from text to number"), with the advice to keep it
  as `deprecated` and to add a new field.
- **`@localess/cli`: `schema diff` lists what differs in each schema**: settings, fields and enum values that come, go, change or move. A
  field in the space that the code does not have reads "in Localess, not in your code; a push deletes it", and changes that take content off
  the website are marked. `schema push` prints the same list before it sends, and warns when it takes a `deprecated` off that was set in the
  app. The diff also lists `validate()` errors, and says when it did not check for lost content.
- **`false` is the same as left out** for a field's `required` and `translatable`, as for `deprecated`: neither is sent, and `schema diff`
  no longer reports a change where one side says `false` and the other nothing.
- **What says nothing is not sent:** an empty `displayName`, `description`, `deprecatedDescription`, `previewField` or `path`, empty
  `labels`, and `fileType: 'any'`. Localess 5.4.0 stores none of it either, so a schema saved in its editor no longer shows in `schema diff`
  with changes nobody made.
- **`@localess/schema`: `validate()` refuses a field whose `kind` Localess does not have** (`field/invalid-kind`), for plain JavaScript.
- **`@localess/schema`: `defineField` refuses every property its kind does not have**, as `defineSchema` does. Before, it took one beside a
  property of the kind: `maxValues` on an `asset` with a `fileType`. `validate()` reports it too (`field/unsupported-property`), for plain
  JavaScript: Localess drops such a property, so `schema diff` showed it after every push.
- **`@localess/schema`: `validate()` refuses a limit that is not a number**, or for `minDate` and `maxDate` not a text
  (`field/invalid-range`).
- **`@localess/schema`: a field's name and its `displayName` can have 50 characters**, 30 before.
- **`@localess/schema`: `validate()` refuses spaces around the `displayName` of a schema or a field** (`schema/display-name-spaces`,
  `field/display-name-spaces`), and so does a push to Localess 5.4.0. The Localess editor always refused them, so such a schema could not be
  saved there. Remove the spaces from the code: the upgrade to Localess 5.4.0 removes the stored ones.
- **`@localess/schema`: `validate()` refuses a label with any kind of space**, such as a tab or a non-breaking one, as Localess always did.
- **`@localess/cli`: a `403` is explained as what it is**: a proxy or a firewall in front of Localess refused the request. It blamed the
  token, for which Localess answers `401`.
- **`@localess/cli`: a Localess before 5.4.0 whose version a proxy takes off the answers** is named as too old by `schema push` and
  `schema diff`. They said that there is no Management API.
- **`@localess/cli`: says when a push was sent again**, because an earlier try got a server error or no answer: Localess may have written it
  all the same, and the counts are then those of the last try.
- **`@localess/cli`: text from Localess is printed without control characters**, such as a document's name in a refused push: an escape
  sequence in it could hide or change what the terminal shows.
- **`@localess/cli`: `translation push --type update-existing` and `delete-missing-key` take no answer from a pipe any more**, as
  `yes | localess …` gave one: without a terminal they stop at once and exit `1`. Use `--yes`. With an open pipe for its input, as some
  pipelines have, the question waited for ever.
- **`@localess/cli`: `translation push` refuses a change of more than 99,998 keys before it sends anything**, and says to push the file in
  parts. Localess 5.3.0 takes at most 100,000 values in one request and answered with an error that did not say what to do.

### Documentation

- **Visual Editor:** the environment URL takes `{locale}` and `{slug}`, which is the full slug since Localess 5.4.0. Before, the full slug
  was `{fullSlug}`; Localess rewrites that one when it is upgraded.
- **Caching:** since Localess 5.3.0 a page shows a change to a linked or referenced document or an asset about a minute later, no longer
  after up to 7 days.
- **Webhooks:** they are in Settings → Webhooks since Localess 5.2.0, and only a Space Admin or an Admin can create them. **Send Again**
  (5.3.0) sends an event once more, with the same `webhook-id`.

## [5.1.0] - 2026-12-28

No changes: the packages are the same as 5.0.1. The version number follows [Localess 5.1.0](https://github.com/localess/localess/releases).
5.0.1 works with it too, and 5.1.0 still works with Localess 5.0.0.

## [5.0.1] - 2026-12-27

### Fixed

- **`@localess/cli` names itself `npx @localess/cli` in every message.** "Please log in first", the errors about the version of Localess,
  the usage lines of `--help` and the verbose output named the command `localess` alone. With `npx` in front, that downloads and runs the
  npm package `localess`, which is not Localess's and has a `login` command of its own. The first line of the files `schema pull` writes
  says `npx @localess/cli schema pull` too: the next pull changes that line in each file, and still recognises the files earlier versions
  wrote. The command lines in the docs and READMEs are written the same way.

## [5.0.0] - 2026-12-27

> **Upgrading from 4.x:** follow [UPGRADING.md](UPGRADING.md), which has the steps in order, per package, with the code before and after.

### Breaking

- **ES modules only: `@localess/model`, `@localess/live-preview`, `@localess/richtext`, `@localess/client`, `@localess/schema`,
  `@localess/react`, `@localess/vue` and `@localess/astro` no longer ship CommonJS** ([ADR 015](docs/decisions/015-esm-only-packages.md),
  replacing ADR 004). Each has `"type": "module"`, ships `dist/**/*.js` as ES modules, and its `exports` give `types` and `default`. Its
  types now resolve as ES modules under `moduleResolution: nodenext`; before, TypeScript read them as CommonJS. A CommonJS app on Node.js 24
  still loads the package with `require()` (TypeScript accepts that under `module: nodenext`, 5.8+). **Jest:** it doesn't transform
  `node_modules`; on Node.js 24.9+ recent Jest loads ES modules through `require()` with `--experimental-vm-modules`, otherwise add
  `transformIgnorePatterns: ['node_modules/(?!@localess/)']`. Vitest needs nothing. For Astro, which is ESM-only itself, nothing could load
  the CommonJS build, and its types for `@localess/astro/toolbarApp` declared a default export `require` would not find.
- **`@localess/client`: `localessClient()` refuses a token that cannot work** (every framework package creates its clients through it).
  Localess 5 tokens name their type in a prefix: `pub_` Public, `prv_` Preview, `mgt_` Management. When the client is created, before any
  request, it throws an `Error` naming the fix for a Management token, for a value without a `pub_` or `prv_` prefix (tokens from before
  Localess 5.0.0 no longer work), and for `version: 'draft'` with a Public token, which failed on the first request with a `403` before. It
  also throws for a Preview token in a browser, where every visitor could read every draft of the space with it: use a Public token there.
  For a browser-only site that only editors can open, such as a preview behind a login, `dangerouslyAllowPreviewTokenInBrowser: true` turns
  that error into a warning in the console. New exports: `localessTokenType()`, `localessTokenProblem()` and the type `LocalessTokenType`.
  - `@localess/nuxt` runs the same check at build time, and `@localess/angular`'s `provideLocalessClient()` at startup.
  - `@localess/vue`, `@localess/react` (every entry point but `/vite`), `@localess/svelte` and `@localess/astro` re-export both functions
    and the type, for `@localess/nuxt` and for app builds.
- **`@localess/react` and `@localess/svelte`: `localessInit()` is now `defineLocaless()`.** Rename the import and the call. In an app using
  `@localess/react/vite`, `import 'virtual:localess-init'` is now `import 'virtual:localess'`.
- **`@localess/vue/vite` works as `@localess/react/vite` does: it calls `defineLocaless()` for you.** `localess()` now takes `origin` and
  `spaceId`, both required, and `enableSync`, `debug` and `fallbackComponent` (a path, or `false`), next to `componentsDir` and
  `components`. In `main.ts`, replace the import of `virtual:localess-vue-components` and the `defineLocaless()` call with
  `import 'virtual:localess'`. The module `virtual:localess-vue-components` and the export `VIRTUAL_LOCALESS_VUE_COMPONENTS_MODULE_ID` are
  removed. The dev server and the build print the configuration in the terminal, with the number of components the folder holds.
- **Every framework package: setting up rendering and fetching are two calls, and only the one that fetches takes a token.**
  `localessInit()`, and Vue's `Localess` plugin, did both, so every app that hydrates shipped its token to the browser, where nothing used
  it. Astro's `localess()` wrote it into the server bundle.
  - `defineLocaless()`, the new name of `localessInit()`, takes `origin`, `spaceId`, `components`, `fallbackComponent`, `enableSync` and
    `debug`. It has no `token`, `version`, `cacheTTL`, `cache`, `fetch`, `fetchInit`, `retry` or `timeoutMs`, and returns nothing.
  - Fetch with a client you create: `export const client = localessClient({ origin, spaceId, token })`, now exported by `@localess/react`
    too, in a server-only file, or in the browser when the app has no server. `@localess/react`'s `getLocalessClient()` is removed: import
    your `client`.
  - `@localess/react/vite`'s `localess()` has no `token`, `version` or `cacheTTL`. Fetch in loaders and server functions with a client in a
    `*.server.ts` file, which may use a Preview token, so pages can show drafts. Prerendering imports the same file.
  - `useLocaless` and `UseLocalessOptions` are removed from `@localess/react`. In a browser-only app, fetch with a router loader, TanStack
    Query, SWR or `useEffect`, and render the document with `LocalessDocument`, which applies live edits: see `docs/vite.md` in the package.
  - `@localess/svelte`: `getLocaless()` is removed. Import your `client`, and build asset URLs with the new `resolveAsset()`,
    `resolveAssetOriginal()` and `resolveAssetDownload()`, as in React. `LocalessSvelteInitOptions` is now `LocalessOptions`.
  - `@localess/vue`: replace `app.use(Localess, { … })` with `defineLocaless({ … })`, before the app mounts. The `Localess` plugin,
    `useLocaless()` and `LOCALESS_INJECTION_KEY` are removed. Import your `client`, and build asset URLs with the new `resolveAsset()`,
    `resolveAssetOriginal()` and `resolveAssetDownload()`. `renderRichText()` uses `resolveAsset()` for the images of an asset by default,
    as in React.
  - `@localess/nuxt`: one token, `token`, which stays on the server, where `useLocalessServerClient()` reads it. **Rename `serverToken` to
    `token`**, and `NUXT_LOCALESS_SERVER_TOKEN` to `NUXT_LOCALESS_TOKEN`. If your config has both, delete the old `token` first: that was
    the public token of 4.x, which is removed, with the auto-imported `useLocaless()`; the module no longer reads
    `NUXT_PUBLIC_LOCALESS_TOKEN`. An SPA (`ssr: false` on a static host) creates its own `localessClient()` in the browser with a Public
    token: see `docs/nuxt.md` in the package. `resolveAsset()`, `resolveAssetOriginal()` and `resolveAssetDownload()` are auto-imported.
  - `@localess/astro`: `localess()` has no `token`, `version`, `cacheTTL`, `timeoutMs`, `retry` or `fetchInit`, and `getLocalessClient()` is
    removed. Create the client in a file of your own, such as `src/lib/localess.ts`, with a token from `astro:env/server`, and import it in
    pages, endpoints and middleware. The token is then read when the server starts and is in no build output. `localessClient()` also takes
    `fetch` and `cache`, which `localess()` could not. Asset URLs keep `resolveAsset()`. `localess()` throws without `origin` or `spaceId`.
  - `@localess/angular`: `provideLocaless()` and `LocalessConfig` have no `token`, `version` or `cacheTTL`. Move them to the new
    `provideLocalessClient({ token, version, cacheTTL })`, next to it in `providers`; it takes `origin` and `spaceId` from
    `provideLocaless()`, and the other options of `localessClient()` too (`cache`, `fetch`, `fetchInit`, `retry`, `timeoutMs`). In
    `app.config.server.ts`, replace the second `provideLocaless()` with a `provideLocalessClient()`. With server rendering or prerendering,
    call it there only, and no token is in the browser (next entry). A browser-only app calls it in `app.config.ts`, with a Public token.
    New exports: `LOCALESS_CLIENT_CONFIG` and the type `LocalessClientConfig`. Asset URLs, in `LocalessAssetService`, `llAsset`,
    `assetUrl()` and rich text, need `provideLocaless()` alone; a test that provided `LocalessClientService` for them now provides
    `LocalessAssetService`.
- **`@localess/angular`: with server rendering, the browser needs no token.** A `routerLink` navigation runs the next page's resolver in the
  browser, which fetched from Localess, so an SSR or prerendered app had to ship a token. Without a `provideLocalessClient()` in
  `app.config.ts`, `LocalessContentService` and `LocalessTranslationService` now request the next page from your own site and read from its
  HTML what the server fetched for it: one request per navigation, still without a full page load, from a server or from prerendered files,
  with the Angular CLI and AnalogJS. A preview deployment that renders drafts keeps showing them after a click.
  - Move `provideLocalessClient()` from `app.config.ts` to `app.config.server.ts`. A resolver needs no change. A call the server does not
    make while it renders the page, such as a search, rejects with an error that names it: answer it from an endpoint of your own.
  - Answer `404` for a missing page: the browser then gets a `LocalessApiError` of status `404`, as from Localess. In a static site, replace
    `PrerenderFallback.Client`, which renders in the browser, with `PrerenderFallback.None`.
  - `@angular/router` is a new peer dependency (`>=22.0.0 <23.0.0`). Every app made with `ng new` lists it.
  - An abort `signal` no longer counts as a different call when the browser takes over what the server fetched.
- **`@localess/react/vite`: components from a folder are opt-in and matched by schema type name**
  ([ADR 016](docs/decisions/016-component-folders.md)).
  - `componentsDir` has no default: it read all of `src`, so routes, pages, tests and stories were registered, and under React Router v7
    (`app/`) nothing. Set it to your components folder; unset, only `components` registers.
  - `componentNaming` is removed. A file serves the schema whose type name its file name gives (`schemaTypeName`, below): `hero-banner.tsx`
    and `HeroBanner.tsx` both serve `hero-banner` and `HeroBanner`, with no option. Drop `componentNaming` from `localess()`.
  - A file is registered with its default export, else its export named after the schema; a file with neither fails with a message naming it
    (it registered the module object, which failed at render).
  - `*.test.*`, `*.spec.*` and `*.stories.*` files are no longer registered.
  - `components` paths are relative to `componentsDir`, or to the project root without one; an entry always wins over a file in the folder.
  - A missing `origin` or `spaceId` fails the build when `virtual:localess` is loaded, no longer when the Vite config is: Vitest and
    `react-router typegen` load the config too, where the environment variables may not be set.
  - New `fallbackComponent` option, a path like a `components` entry: an app using the plugin could not give `localessInit()` a fallback
    component. A fallback file inside `componentsDir` is not registered for a schema.
  - `normalizeComponentKey`, `createComponentIndex`, `formatComponentKeyCollisions` and the `ComponentNamingStrategy` type are no longer
    exported by `@localess/react`, `/ssr` or `/rsc`: nothing in the package used them, and a hand-written registry keeps the keys you chose.
    To turn a schema id into its name, use `schemaTypeName`.
- **`@localess/vue/vite`: components from a folder are opt-in and matched by schema type name**
  ([ADR 016](docs/decisions/016-component-folders.md)), as in `@localess/react/vite`.
  - `componentsDir` has no default: it read all of `src`, so `App.vue`, views and layouts were registered. Set it to your components folder;
    unset, only `components` registers.
  - `componentNaming` is removed. A file serves the schema whose type name its file name gives (`schemaTypeName`): `hero-banner.vue` and
    `HeroBanner.vue` both serve `hero-banner` and `HeroBanner`, with no option. Drop `componentNaming` from `localess()`.
  - A file without a default export fails with a message naming it (it registered the module object).
  - Histoire stories (`*.story.vue`) are no longer registered.
  - `components` paths are relative to `componentsDir`, or to the project root without one; an entry always wins over a file in the folder.
    A path that does not resolve fails with `[@localess/vue/vite] components.<key>: …`.
  - `schemaTypeName` is exported from `@localess/vue`; `normalizeComponentKey` and the `ComponentNamingStrategy` and `ComponentNaming` types
    are no longer exported. Use `schemaTypeName` to turn a schema id into its name.
- **`@localess/nuxt`: components from a folder are opt-in and matched by schema type name**
  ([ADR 016](docs/decisions/016-component-folders.md)), as in `@localess/vue/vite`.
  - `componentsDir` has no default (it was `~/components/localess`): set it, or only `components` registers. It takes Nuxt's aliases (`~`,
    `@`, `~~`), a path from the project root, or an absolute path.
  - `componentNaming` is removed. A file serves the schema whose type name its file name gives: `hero-banner.vue` and `HeroBanner.vue` both
    serve `hero-banner` and `HeroBanner`. Drop `componentNaming` from `nuxt.config.ts`.
  - The folder's files are no longer Nuxt components too: a schema file `RichText.vue` under `~/components/localess` became Nuxt's
    `LocalessRichText` and replaced the SDK's component app-wide.
  - Nuxt's suffixes are dropped from a name (`Map.client.vue` serves `Map`), and a `.client.vue` component renders on the client only, as in
    Nuxt. `.server.vue` and `.island.vue` files are not registered, with a build warning.
  - Files Nuxt ignores (`ignore`, `-` prefixed names) and Histoire stories (`*.story.vue`) are skipped.
  - `components` and `fallbackComponent` paths are relative to `componentsDir`, or to the project root without one; a `components` path that
    does not exist now fails the build, naming the entry.
  - In `nuxt dev`, adding or removing a file in the folder regenerates the registry again, wherever the folder is. The module now watches it
    itself: Nuxt reports its `app`, `server` and `shared` folders only, so a folder such as `~~/blocks` needed a restart.
- **`@localess/astro`: components from a folder are opt-in and matched by schema type name**
  ([ADR 016](docs/decisions/016-component-folders.md)), as in `@localess/react/vite` and `@localess/vue/vite`.
  - `componentsDir` has no default: it read all of `src`, so pages and layouts were registered and two `index.astro` files collided. Set it
    to your components folder; unset, only `components` registers.
  - `componentNaming` is removed. A file serves the schema whose type name its file name gives (`schemaTypeName`, now exported):
    `hero-section.astro` and `HeroSection.astro` both serve `hero-section` and `HeroSection`.
  - `toCamelCase()` (deprecated since v4) and `normalizeComponentKey` and the `ComponentNamingStrategy` type are no longer exported. Use
    `schemaTypeName`.
  - `enableFallbackComponent` and `customFallbackComponent` are replaced by one option, `fallbackComponent`, the path of your own component,
    as in `@localess/react/vite` and `@localess/nuxt`. It is exported apart from the registry, so no schema renders it by name, even when
    its file is inside `componentsDir`.
  - The built-in `FallbackComponent.astro` is removed: it showed the message `LocalessComponent` renders by default in a styled box. Drop
    `enableFallbackComponent`, or set `fallbackComponent` to a component of yours.
  - A `components` path that does not resolve now always fails the build; with the fallback on it was skipped silently. Paths are relative
    to `componentsDir`, or to the project root without one.
- **`@localess/client`: the component-naming helpers are removed** ([ADR 016](docs/decisions/016-component-folders.md), superseding ADR
  012): `normalizeComponentKey`, `splitComponentWords`, `createComponentIndex`, `formatComponentKeyCollisions`, `DEFAULT_COMPONENT_NAMING`
  and the `ComponentNaming`, `ComponentNamingStrategy`, `ComponentIndex` and `ComponentKeyCollision` types. Every framework package now
  matches a component to a schema by `schemaTypeName` from `@localess/model`, so nothing used them; matching components is not the API
  client's concern. `@localess/angular`, which re-exports all of `@localess/client`, no longer exports them either.
- **`@localess/react/vite/virtual-modules` is types only.** It declares `virtual:localess` and `virtual:localess-components` for
  `compilerOptions.types`, as documented, and its JavaScript file was empty; the package no longer ships it, so the subpath's `exports`
  entry has `types` alone and an `import` of it fails to resolve. Keep it in `compilerOptions.types` and remove any `import` of it.
- **`@localess/angular` requires Angular 22** (peer range `>=22.0.0 <23.0.0`, was `>=21.0.0 <23.0.0`), which needs Node.js 24.15 or later.
  It is built with Angular 22, which needs TypeScript 6.0, and Angular supports an app only on the Angular version a library was built with
  or a newer one. Angular 21 apps: stay on `@localess/angular@4`, or update Angular first (`ng update @angular/core@22 @angular/cli@22`).
- **`@localess/cli` can no longer be imported.** `main`, `types` and `exports["."]` pointed at the executable, so `import '@localess/cli'`
  parsed the importing process's arguments as a command and could exit it; its 42 type declarations described internals and exported
  nothing. The package now exposes only its `localess` binary (and `./package.json`) and ships no declarations. Running `localess` or
  `npx @localess/cli` is unchanged.
- **No package ships `SKILL.md` any more:** each ships `AGENTS.md` and `docs/` instead. An `@node_modules/@localess/<pkg>/SKILL.md` line in
  your `AGENTS.md` or `CLAUDE.md` now names a missing file. **Migration:** remove those lines and run `npx @localess/cli agents-md`, which
  writes the rules and doc index of every installed `@localess/*` package into your `AGENTS.md` and names any such line it finds.
- **`@localess/live-preview` no longer exports `resetSyncForTest`, and `SyncController` has no `reset()`.** Both were marked `@internal` for
  tests but were in the public types. A test now resets the shared script load by removing the `#localess-js-sync` tag (and
  `window.localess`) after each test, which test cleanups already did: the load is shared only while its tag is in the page, so a router
  that replaces `<head>` also gets the script loaded again. To reset a controller, call `init(origin, false)`.
- **`@localess/richtext`: `parseMarkdownToRichText(markdown)` takes no options and returns `{ doc }`**, without `unsupported`. A table was
  the only thing it reported, and it converts tables now. Remove the second argument and any use of `unsupported`;
  `@localess/richtext/markdown-parser` no longer exports the parse types and `RichTextParseError`, which `@localess/richtext` and
  `/html-parser` still do.
- **`@localess/richtext`: `parseHtmlToRichText` converts tables, images and line breaks.** A `<table>` or `<img>` was `unsupported`, so
  `unsupported: 'throw'` stopped at it, and a `<br>` became a space. The rich text editor of Localess 5 has all three; that of Localess 4
  opens a document with one of them as empty.
- **`@localess/richtext` no longer exports `UnsupportedTracker` and `emptyDocument`.** They are the HTML and Markdown parsers' internals,
  never documented, and were public only because `src/index.ts` re-exported their module whole. `RichTextParseError` and the parse types
  (`RichTextParseOptions`, `RichTextParseResult`, `RichTextUnsupportedPolicy`, `RichTextUnsupportedReport`) are still exported. For an empty
  document, write `{ type: 'doc', content: [] }`.
- **`@localess/model`: `ContentData` has no fields beyond `_id` and `_schema`; type your content.** It had an index signature,
  `[field: string]: ContentDataField | undefined`, and `ContentDataField` included `any`, so every field of untyped content was `any`:
  `content.data.title.toUpperCase()` compiled whatever `title` held. Now `content.data.title` on untyped content fails with
  `Property 'title' does not exist on type 'ContentDataSchema'`. **Migration:** pass your schema's type, generated by
  `localess type generate` or inferred with `@localess/schema`: `getContentBySlug<Page>('home')`, `Content<Page>`,
  `LocalessSchemaProps<Hero>`, `SchemaComponent<Hero>`. Generated types satisfy `T extends ContentData` as before. `ContentDataField` stays,
  without `any`, as the union of values a field can hold. `localessEditableField('title')` without a generic still takes any field name;
  with one (`localessEditableField<Page>('title')`) it takes only that type's fields.
- **`@localess/model` and `localess type generate`: `ContentRichText` describes a rich text node as stored.** Its `type` is required, and it
  gains the optional `text`, `marks` (the new `ContentRichTextMark`: `type`, `attrs?`) and `attrs` of the TipTap JSON Localess stores, plus
  `kind?: never`, so a link, asset or reference value is never mistaken for rich text. `attrs` values are `string | number | boolean | null`
  (a heading's `level`, a link's `href`), which also keeps the type serializable for frameworks that check it, such as TanStack Start server
  functions. The `LocalessContentRichText` that `type generate` writes into `localess.d.ts` changes the same way (with
  `LocalessContentRichTextMark` beside it); a test keeps the two in step. **Migration:** run `localess type generate` again: a
  `localess.d.ts` from an older CLI has `type?: string`, and its rich text fields no longer fit the rich text components
  (`Type 'ContentRichText' is not assignable to type 'LocalessRichTextInput'`). A rich text value built by hand needs its `type`
  (`{ type: 'doc', content: [...] }`). `@localess/richtext`'s `LocalessRichTextLinkAttrs` is a type alias instead of an interface, so its
  documents fit `ContentRichText`.
- **`@localess/model`: `Content` is a type alias, and its `kind` is `'document'`.** `getContentBySlug`, `getContentById` and resolved
  `references` serve documents only; a folder slug fails with not found. It was typed `'folder' | 'document'`, inherited from
  `ContentMetadata`, which keeps both because `getLinks()` and `links` list folders too. A `Content` is still a `ContentMetadata`.
  **Migration:** remove `content.kind === 'folder'` checks, which never matched and now fail to compile. Augmenting it with
  `declare module '@localess/model' { interface Content { … } }` no longer merges.
- **`localess type generate`: the types it declares itself start with `Localess`, and `--prefix` is gone.** `ContentAsset`, `ContentLink`,
  `ContentReference`, `ContentRichText`, `ContentRichTextMark` and `ContentData` are now `LocalessContentAsset`, …, `LocalessContentData`. A
  schema's type can no longer clash with one, so a schema may be called `content`, `assets` or `content-link`, and its type is no longer
  renamed (`Content`, not `Content2`). A schema `record` works too: the file no longer uses TypeScript's `Record`, which its type replaced.
  `--prefix` had only that clash to solve. The fixed components of the OpenAPI spec that Localess 5 serves have the same prefix. The types
  of `@localess/model` and the framework packages keep their names. **Migration:** run `localess type generate` without `--prefix`, and
  rename the helper types where you import them from the generated file (`ContentData` → `LocalessContentData`); schema types lose the
  prefix you passed.
- **`@localess/schema`: only ids whose type name starts with `Localess` are reserved.** `validate()` refused 10 names such as `Content` and
  `Links` (`schema/reserved-id`); it now accepts them and refuses `localess-hero`, as Localess 5 does. The prefix is exported as
  `RESERVED_SCHEMA_PREFIX`. **Migration:** rename a schema whose id starts with `localess`, in Localess and in code.
- **Kinds and types are lower case, as Localess 5.0.0 stores and returns them.** Field kinds are `text`, `textarea`, `richtext` (was
  `RICH_TEXT`), `markdown`, `number`, `color`, `date`, `datetime`, `boolean`, `option`, `options`, `link`, `reference`, `references`,
  `asset`, `assets`, `schema` and `schemas`; schema types are `root`, `node` and `enum`; the `kind` of a link, asset and reference value in
  content is `link`, `asset` and `reference`; a content's `kind` is `folder` or `document`. Only lower case is accepted: an upper-case value
  such as `'TEXT'` or `'ROOT'` is a compile error and is refused by Localess 5.0.0, which turns stored upper-case values into lower case in
  its Firebase import. Asset file types are lower case too: `any`, `image`, `video`, `text`, `audio` and `application`.
  - `@localess/model`: `SchemaType`, `SchemaFieldKind` and every field, content value (`ContentLink`, `ContentAsset`, `ContentReference`),
    `ContentMetadata.kind` and `AssetFileType` type use the lower-case literals.
  - `@localess/schema`: `defineSchema` / `defineField` / `defineEnum` take and infer the lower-case values, and `validate()` messages name
    them in lower case (`must be a node schema, not an enum`).
  - `@localess/client`: `getLinks({ kind })` takes `'document' | 'folder'` and sends `kind=document`.
  - `@localess/cli`: `schema pull` writes, `schema push` / `diff` / `validate` read and `type generate` emits the lower-case values; the
    push checks name them in lower case (`its type is node and can't change to root`).
  - `@localess/react`, `@localess/angular`, `@localess/vue`, `@localess/nuxt`, `@localess/svelte`, `@localess/astro`: compare content values
    against the lower-case kinds; regenerate types with `localess type generate` and update any `'LINK'` / `'ASSET'` / `'REFERENCE'` /
    `'DOCUMENT'` / `'FOLDER'` literal in your code.
- **`defaultValue` is gone from fields** (`@localess/model` `SchemaFieldBase`, `@localess/schema`, `@localess/cli`): Localess stored it but
  never filled it in, and Localess 5.0.0 drops it. A field that sets it is now a compile error; delete the property. `validate()` no longer
  has `field/default-value-too-long`.
- **`@localess/cli` needs Localess 5.0.0 and a Management token.** Every command that talks to Localess now calls the Management API
  (`<origin>/api/management/v1/spaces/{spaceId}/…`) with the token in `Authorization: Bearer`, instead of `/api/v1/…?token=` and
  `X-API-KEY`. Create a **Management token** (`mgt_…`) in Settings → Access Tokens (shown once) and run `localess logout` + `localess login`
  again, or update `LOCALESS_TOKEN` in CI: tokens from before Localess 5.0.0 no longer exist, and public/preview tokens are for websites.
  `login`, `LOCALESS_TOKEN` and the credentials file warn when the token doesn't start with `mgt_`. Every command that calls Localess needs
  5.0.0; keep `@localess/cli@4` for Localess 4.x.
- **`@localess/cli` no longer stops for a newer Localess, and `LOCALESS_SKIP_VERSION_CHECK` is removed.** Before each command the CLI
  downloaded `/assets/version.json` and refused any other major version, or a self-built image that called its version `v5.0.0` or `main`.
  Now it reads the version from the first Management API answer (`X-Localess-Version`), without a request of its own, and stops only when
  Localess is older than the command needs, before it writes anything. `login` checks it too. When Localess can no longer serve an older
  CLI, it answers `426`, and the CLI says which version to install.
- **`@localess/cli` needs Node.js 24.15.0 or later** (was 24.0.0), as its dependency `@inquirer/prompts` 10 does, and so does
  `@localess/angular`, as Angular 22 does. The other packages still need 24.0.0.
- **`@localess/cli`: `translation push` plans locally, and `pull` / `diff` read stored values.** `push` reads the space's keys (and, for
  `update-existing`, the locale's stored values), works out the keys its `--type` acts on and sends only those to the Management API's
  translation actions (`…/translations/:locale/create`, `…/update`, `…/translations/delete`), which answer `{ message, keys, skipped }`
  instead of `{ message, ids, dryRun? }`. `--dry-run` prints the plan and sends nothing. `delete-missing-value` is removed.
  `delete-missing-key` runs only with the space's default locale, never with a file that has no keys, and deletes only keys with a value in
  the default locale: a key with none is never in a pulled file, so it is listed and kept, with its other locales' values. With `-f nested`
  it keeps a parent key too (`button` beside `button.save`), which a nested file can't hold. Refused before any request, naming what was
  found: a file that is not a JSON object, an empty or non-string value (in `nested` files too, where numbers and `null` were turned into
  text), a value over 10,000 characters, new keys outside the key rule, a change over Localess's 5 MB request limit. A locale the space
  doesn't have is refused too, naming the space's locales, for every `--type` and with `--dry-run`. `translation pull` and `diff` read the
  values Localess stores for the locale: `--draft` and `--raw` are removed, and `pull` no longer fills gaps from the default locale — read
  the CDN API (`@localess/client`) for the file your app is served. This replaces `--raw` and `delete-missing-value`, which 4.0.3 added.
- **`@localess/cli`: `schema push` creates and updates only; `--delete` and `--yes` are removed.** The push sends `{ schemas }` to
  `POST …/schemas` (Localess 5.0.0 refuses the old `type` / `dryRun` body) and keeps the schemas the code leaves out, with a warning that
  says how many: delete schemas in the app. `--dry-run` no longer asks the server; it prints the local plan and sends nothing. Before
  sending, the CLI runs the server's checks against the code's and the space's schemas (a type change; a duplicate field name, a
  `previewField` that can't be the preview, a block or option field naming a schema of the wrong type) and exits `1` on any; with nothing to
  create or update it sends nothing. The answer's counts and ids have no `deleted`, and `SchemaPushType` is gone.
- **`@localess/cli`: `translation diff` and `schema diff` exit `2` when they fail**, as `diff(1)` does: `0` when nothing differs, `1` when
  something differs, `2` when the comparison could not run (not logged in, a file that cannot be read, an API or network error, a usage
  error, a blocked platform version). A scheduled drift check can now tell a change made in the app from a broken check. A script that tests
  for exactly `1` on failure needs updating.
- **`@localess/cli`: `schema pull` names each const by the schema's type name**, its id in PascalCase, as `type generate` names its type: an
  id starting lower case, such as `heroBanner`, now exports `HeroBanner`. Update imports of pulled files
  (`import { HeroBanner } from './schemas/hero-banner'`); the `id`, and so `_schema` in content, stays as written.
- **`@localess/model` / `@localess/schema`: an `asset` or `assets` field takes one file type, `fileType`; `fileTypes` is removed**, as in
  Localess 5.0.0. Localess only ever read the first entry of `fileTypes`, and its schema editor saved `fileType`. Replace
  `fileTypes: ['IMAGE']` with `fileType: 'image'`; `defineField` now refuses `fileTypes` at compile time. The Firebase import of Localess
  5.0.0 turns a stored `fileTypes` into `fileType`.
- **`@localess/model`: `Space.localeFallback` is now `Space.defaultLocale`**, as Localess 5.0.0 returns it.
- **`@localess/client` calls the CDN API at `<origin>/api/cdn/v1/…`**, the path Localess 5.0.0 names it by, instead of `/api/v1/…`.
  `assetLink`, `assetOriginalLink` and `assetDownloadLink` (and the asset URLs of `@localess/react` and `@localess/angular`) return
  `/api/cdn/v1` URLs too. Localess 5.0.0 still serves `/api/v1` as a deprecated alias, so URLs already stored or cached keep working, and
  the Angular image loader still transforms them; Localess 4.x has no `/api/cdn/v1`, so keep the 4.x packages for it.
- **`@localess/svelte`: `localessEditable` is spread, not an action.** `use:localessEditable={data}` set `data-ll-id` and `data-ll-schema`
  only in the browser, once the page hydrated, since Svelte runs actions there alone: server-rendered and prerendered Svelte pages shipped
  blocks the Visual Editor could not select until then, where every other framework package renders them. `localessEditable(block)` now
  returns the attributes, as `localessEditableField` and `@localess/react`'s `localessEditable` do, and they follow the block when it
  changes. Replace `use:localessEditable={data}` with `{...localessEditable(data)}`.
- **`@localess/react` and `@localess/vue` (and `@localess/nuxt`): the rich text option `renderers` is now `components`, and a component gets
  flat, typed props.** Rename the prop of `LocalessRichText` and the option of `renderRichText` and `useLocalessRichText`; `renderers` stays
  for functions that return an HTML string (`renderRichTextToHtml`, `useLocalessRichTextHtml`, Angular's `llRichText` pipe), which keep
  their `{ attrs, children }`. A component received the stored node (`attrs`, `type`, `marks`, `content`, `context`); it now gets what its
  element needs, so `link: props => <a {...props} className="link" />` works: `href`, `target`, `rel` and `className` (`class` in Vue) for a
  link, `level` and `text` for a heading, `language` and `text` for a code block, `start` for an ordered list. A type the SDK does not know
  gets its attributes as one `attrs` object. Replace `attrs.href` with `href`, `attrs.level` with `level`, and so on; `context` is gone.
  `LocalessReactRichTextRenderers` is now `LocalessReactRichTextComponents`, `LocalessVueRichTextRenderers` is
  `LocalessVueRichTextComponents`. New types: `LocalessReactRichTextComponentProps`, and `LocalessRichTextComponentProps` from
  `@localess/richtext` and `@localess/vue`; new `componentProps()` in `@localess/richtext` for renderers of other frameworks.
- **`@localess/svelte`: `LocalessRichText` takes Svelte components.** Its `renderers` prop, functions that returned an HTML string, is
  replaced by `components`: node or mark type to Svelte component, with the same flat props as above and a `children` snippet, so a link can
  open a dialog or read context. The content renders as Svelte elements instead of `{@html}`. Turn each function into a component, or call
  `renderRichTextToHtml(content, { renderers })`, now exported, where you need a string. New types: `LocalessSvelteRichTextComponents`,
  `LocalessSvelteRichTextComponentProps`, `LocalessSvelteRichTextAttributes` (which allows event handlers).
- **`@localess/astro`: `LocalessRichText.astro` takes Astro components.** Its `renderers` prop is replaced by `components`: node or mark
  type to `.astro` component, with the same flat props and the children in the default slot, so a link can have its own `<style>`,
  `<script>` or island. `renderRichTextToHtml(content, { renderers })` still takes string functions. New types:
  `LocalessAstroRichTextComponents`, `LocalessAstroRichTextComponent`, `LocalessRichTextComponentProps`.
- **`@localess/angular`: `ll-rich-text` takes Angular components.** Its `renderers` input is replaced by `components`: node or mark type to
  component, whose inputs get the same flat props, and whose `children` input gets the content as a `TemplateRef` for `ngTemplateOutlet`. It
  renders Angular elements instead of `[innerHTML]`: hydration keeps the server's elements, and a live edit updates them in place. The
  public `html()` signal of the component is gone. The `llRichText` pipe still returns HTML and takes string `renderers`. New types:
  `LocalessAngularRichTextComponents`, `LocalessRichTextComponentProps`.
- **Rich text: a link without a usable URL renders as its text**, in every package. An empty, `javascript:` or `data:` `href` rendered
  `<a href="">`, which reloads the page when clicked. A custom `link` renderer is not called for it, so its `href` is never empty.

### Security

- **`@localess/cli`: `login` left an existing `.localess/credentials.json` readable by others.** The file was written with mode `0600`,
  which Node applies only when it creates the file, minus the umask; a file that already existed (from an older CLI, or copied in) kept its
  mode, `0644` say, through every later `login` and `logout`. Both now set `0600` on the file whether or not it existed. Windows has no such
  mode bits: there the folder's permissions apply.
- **`@localess/client`: `findLink` returned a link's URL as stored, `javascript:` included.** Anyone who could edit content could put
  `javascript:alert(document.cookie)` into a `link` field, and `<a href={findLink(...)}>` ran it on your site. A `javascript:`, `data:` or
  `vbscript:` URL (however its scheme is spaced or cased) now resolves to `'#'`, and so does a URL link without a `uri`. Localess refuses
  such URLs in the editor too.
- **`@localess/client`: `debug: true` logged the token in clear.** The `Client Options` line printed the whole options object and each
  `fetch url` line the full URL with `?token=…`, so a Preview token reached server logs. Both now show `token: '***'` / `token=***`, as
  error messages already did.

### Changed

- **`@localess/client`: a document that does not exist prints one line, not a box.** A site answers unknown addresses all day, and each one
  put twelve lines in the server's log, or in every visitor's console in an SPA. `getContentBySlug` and `getContentById` now print it once
  with `console.warn`; the error they throw is the same, with its `hint`. Other failures print the box, also a `404` that is not about a
  document. The `[Localess:Client]` before every line has colours in a terminal only, like the box, so a browser's console no longer shows
  their codes.
- **`@localess/angular` shares one client per server process.** Angular bootstraps a new application for every request and prerendered page,
  and each created its own client, so the cache of `cacheTTL` never served a second request: every page fetched its content and translations
  again. On the server, every application rendered with the same `provideLocalessClient()` call now shares one client and its cache, as the
  other framework packages do: content changed in Localess shows up after `cacheTTL` at most (default 5 minutes; `false` turns it off). In
  the browser each app keeps its own. In the `angular-ssr` playground, 84 requests made 324 API requests before and 170 after.
- **One message for a block whose schema has no component, in every framework package.** Without a fallback component, `LocalessComponent`
  (and `LocalessServerComponent` in `@localess/react/ssr`) renders "No component for schema **teaser-card**. Add a **TeaserCard** component
  to `componentsDir`, or register one for **teaser-card** in `components`." in `@localess/react`, `@localess/vue` (so `@localess/nuxt`),
  `@localess/svelte` and `@localess/astro`; `@localess/angular`, which has no `componentsDir`, renders "No component for schema
  **teaser-card**. Register a component for **teaser-card**.". It replaces "LocalessComponent could not find component with key …" (React's
  read "could not found"). The same text is logged with `console.warn`, once per schema, and only when no fallback renders: React and
  Angular logged a `console.error` on every lookup, even when the fallback rendered, and Vue and Svelte logged nothing. `@localess/astro`
  threw, so a block of a schema added in Localess after the site was built failed the whole page. **`@localess/angular` now renders the
  message** (`<ll-missing-component>`) where it rendered nothing.
- **Editors can select a block that has no component** in every framework package. The message and the fallback component get the block's
  `data-ll-id` and `data-ll-schema`, as a registered component does; the message had neither, and `@localess/vue`'s fallback did not either.
- **The packages are built with TypeScript 6.0** (was 5.9). A project on TypeScript 5.9 still type-checks against their declarations.
- **The packages are tested with Vitest 5, and on SvelteKit 3, AnalogJS 3, Next.js 16.5 and Astro 7.5.** No peer range changes:
  `@localess/svelte` does not depend on SvelteKit, so SvelteKit 2 apps keep working. The docs follow the new majors: SvelteKit 3's `#lib`
  alias (`$lib` on SvelteKit 2), and AnalogJS 3's `angular()` and `nitro()` plugins next to `analog()`.
- **The playgrounds are named by rendering mode**: `<framework>-ssr` and `<framework>-ssg` (`next-ssr`, `next-ssg`, …, `analog-ssg`), each
  package `playground-<folder>`. `next`, `astro` and `react-router` were the names of the frameworks they demo, which npm then resolved to
  the playground in place of the framework. The root scripts are `start:angular-ssr`, `start:angular-ssg`, `start:analog-ssr` and
  `start:analog-ssg`.
- **`@localess/model`: every type is a type alias; the package declares no `interface`.** `ContentMetadata`, `ContentAsset`, `ContentLink`,
  `ContentReference`, `ContentDataSchema`, `AssetMetadata`, `Links`, `References`, `Assets`, `Translations`, `Locale`, `Space` and the
  schema wire model (`SchemaFieldBase`, the `SchemaField*` kinds, `SchemaEnumValue`, `SchemaComponentExport`, `SchemaEnumExport`) keep their
  shapes; an extending interface became an intersection (`SchemaFieldBase & SchemaFieldTranslatable & { kind: 'text'; … }`). Your own
  interfaces can still `extends` them. Only augmenting one with `declare module '@localess/model' { interface Space { … } }` no longer
  merges. A lint rule keeps new interfaces out of the package.
- **`@localess/cli`: `type generate` writes type aliases, not interfaces.** `export type Page = { … }` instead of
  `export interface Page { … }`, for every schema and helper type, as `@localess/model` declares its types and `@localess/schema` infers
  them. An interface has no implicit index signature, so a generated `Page` did not fit a `Record<string, unknown>` constraint (framework
  props, serializability checks) that the inferred type of the same schema fits. The fields are unchanged, and your own
  `interface X extends Page` still compiles. **Migration:** run `localess type generate` again; only code augmenting a generated type with a
  second `interface Page { … }` breaks.
- **`@localess/model`: the JSDoc of `Links`, `References` and `Assets` says a lookup can miss.** A key is absent when its target was
  deleted, is not published, or was not resolved, while the type still says every lookup succeeds. Check the result
  (`references?.[uri]?.data`), or enable `noUncheckedIndexedAccess`, which types a lookup as `T | undefined` and keeps `Object.values`
  non-optional.
- **`@localess/schema`: an app bundle leaves out schema files imported only for their types**, even without `import type`. `defineEnum`,
  `defineField`, `defineSchema` and `defineConfig` are marked free of side effects (`/* @__NO_SIDE_EFFECTS__ */`), so Rollup, Rolldown and
  Vite drop a definition the app never reads at run time. Before, a plain `import { Page }` kept by `verbatimModuleSyntax` bundled every
  schema file and the `@localess/schema` functions they call. `import type` is still the way to be sure: not every bundler honours the
  annotation (esbuild does not drop them).
- **`@localess/schema`: `validate()` refuses a field name or a schema id defined more than once** (`field/duplicate-name`,
  `schema/duplicate-id`), once per name or id and case-sensitive, as Localess does. `defineSchema` and `defineConfig` already threw on them;
  `validate()` now catches them in a config of plain objects too, so `schema validate` reports them offline, and `schema push` no longer
  sends two schemas with one id.
- **`@localess/schema`: `validate()` accepts the schema ids Localess accepts**: a letter first, then letters, digits, `-`, `_` or `.`, a
  letter or digit last (`hero-banner`, `blog.post`). It refused all but letters and digits, so `schema push` refused a space's own schemas.
  An id's type name is its PascalCase (`-`, `_` and `.` separate words): `validate()` refuses two ids that take one type name
  (`schema/type-name-clash`: `hero-banner` and `HeroBanner`), or two that differ only in case (`HTMLBlock` and `HtmlBlock`, whose component
  files macOS and Windows take for one), and checks the reserved prefix against it (`localess-hero` takes `LocalessHero`), as Localess 5.0.0
  does.
- **`@localess/schema`: a bare field literal in `defineSchema({ fields })` is checked as `defineField` checks it.** A property the field's
  kind does not have (`maxLength` on a `number`, `fileTypes` on an `asset`) compiled silently and was sent to Localess; it is now a compile
  error. Wrapping fields in `defineField` is optional.
- **`@localess/schema`: `validate()` refuses a range no value can satisfy** (`field/invalid-range`): `minLength` above `maxLength`,
  `minValue` above `maxValue`, `minValues` above `maxValues`, or a length or count that is negative or not a whole number. The editor
  applied both bounds, so such a field could never be filled; Localess 5.0.0 refuses them too. An `options` field whose `minValues` is more
  than its enum's values gets a warning (`field/min-values-unreachable`).
- **`@localess/cli`: `--verbose` shows every connection and file action, on every command.** That now includes the npm update check, the
  version check, retries with their delay, the time of each request, every file read, written, deleted or run, where the credentials come
  from, stack traces and the exit code; `logout` has the option too. The lines go to stderr instead of stdout, start with `[verbose]`, and
  never hold the token or the text of a translation.
- **`@localess/cli` prints less without `--verbose`, and errors in one line.** Gone from the normal output: the credentials line, the
  options received and the progress lines. Results say how much: `Saved 4 translations for "en" to en.json`,
  `Types for 3 schemas written to …`. Errors name the cause (`File not found: en.json`,
  `Can't reach https://…: connection refused (ECONNREFUSED)`) without a stack trace, `login` says why it failed, and a `5xx` that stays
  after the retries gets the same error box as a `4xx`. The dry run of `schema push` reads `Dry run: would create …` instead of
  `[DryRun] Would create …`. Help shows `localess` instead of `Localess CLI`.
- **`@localess/cli` refuses what it ignored.** `translation push --format` and `schema validate --format` refuse an unknown value; `login`
  with credentials other than those in use, and a `logout` that fails, exit `1`.
- **`@localess/cli`: the "Update available" box goes to stderr**, so `schema validate --format json` prints valid JSON when an update
  exists. `NO_COLOR` now turns off all colours.
- **`@localess/cli`: dependencies updated**, `@inquirer/prompts` to 10, `chalk` to 6, `commander` to 15.1, `jiti` to 2.7 and `zod` to 4.6.
  All packages build with Vite 8.4.
- **`@localess/client`: editors now show the Visual Editor re-exports as deprecated.** `loadLocalessSync`, `localessEditable`,
  `localessEditableField`, `isBrowser`, `isServer`, `isIframe` and the types `LocalessSync`, `EventToApp`, `EventToAppOf`, `EventToAppType`
  and `EventCallback` were marked in a way TypeScript ignores. They still work; import them from `@localess/live-preview`.
  `@localess/react`, `@localess/vue`, `@localess/svelte` and `@localess/angular` now take them from there, so importing them from a
  framework package gives no warning.
- `@localess/client`, `@localess/react`, `@localess/vue` and `@localess/cli` no longer publish the type files of their tests.
- **`@localess/react`, `@localess/vue`, `@localess/astro` and `@localess/client` use the installed `@localess/live-preview`** instead of a
  copy inside their own files. An app that also imports `@localess/live-preview` now shares one copy with them, so the Visual Editor script
  is loaded once, and `@localess/client`'s deprecated re-exports (`loadLocalessSync`, `localessEditable`, …) are the installed package's own
  functions.
- **`@localess/react` and `@localess/vue` declare `vite` (5 to 8) as an optional peer dependency.** Their `/vite` plugins use its types,
  which no manifest said before. Apps without Vite are not affected.
- **`@localess/cli`: `schema diff` and `schema push` report `Only in code` / `Different` / `Only in Localess`**, the section names
  `translation diff` uses, instead of `Create` / `Update` / `Stale`. `schema diff` also runs the checks `push` runs before sending and
  prints any under `Localess would refuse a push:`, exiting `1`, so a CI drift gate catches a push Localess would refuse.
- **`@localess/cli` error hints:** a `401` explains that a Management token is needed; a `404` or an answer that isn't JSON, from an origin
  without the Management API, names the CLI for Localess 4; a `503` with `Retry-After` (a space being imported) is reported at once instead
  of retried. The token is never part of a URL, the debug output or an error box.
- **`@localess/client` error hints name the token types of Localess 5.0.0.** A `401` says the SDK needs a Public token (published content)
  or a Preview token (drafts, Visual Editor) that Management tokens don't work here, and that a token works in its own space only; a `403`
  says draft content (`version=draft`) needs a Preview token. The `Required` row of the error box and the `hint` read the API's
  `details.requiredTypes` (e.g. `Required token type(s): preview.`) instead of the `requiredPermissions` of older platforms. Both hints end
  with the link to the space's token settings, after what the API sent, so nothing runs into the URL (it read
  `…/settings/tokens API response: "…"`).
- **`@localess/client` `getLinks()` follows `version: 'draft'`.** Localess 5.0.0's `/links` lists folders and **published** documents only,
  unless asked for `version=draft` (a Preview token), which lists every document. `getLinks()` now sends `version=draft` when the client is
  created with `version: 'draft'`, as `getContentBySlug`, `getContentById` and `getTranslations` already did, so preview and Visual Editor
  sites that build navigation from it see unpublished documents again. `LinksFetchParams.version` overrides it per call. A published client
  asks for the published list, as before.
- **Every package but `@localess/live-preview`: new npm descriptions.** Most said only "… for Localess's API", which says nothing about what
  a package does. Each now names the Localess headless CMS and lists what the package gives you: the framework packages name their
  meta-frameworks (Next.js, React Router, TanStack Start, SvelteKit), `@localess/nuxt` says it wraps `@localess/vue`, and richtext, schema,
  model and the CLI list their parsers, validation, helpers and commands. The package table of the root README says the same.
- **Every README: "Localess" links to [localess.app](https://localess.app), not the platform's repository.** The first link a newcomer met
  was the CMS's source code. Each package's Documentation section also links its guide on the site (Next.js, React Router, TanStack Start,
  Angular, AnalogJS, Nuxt, SvelteKit, Astro, Node.js, Schema as Code, the CLI, the Visual Editor, the Rich Text field); the site has no
  guide for `@localess/model` or `@localess/vue`. The root README links its guides, and its Setup page and the platform repository for
  running Localess yourself.
- **Every package: new npm keywords.** Each now starts with `localess`, `cms` and `headless-cms`, then names what it is for: the
  meta-frameworks a framework package supports (`nextjs`, `react-router`, `tanstack-start`, `sveltekit`, `analog`), and the parsers,
  renderers and commands of richtext and the CLI. The framework packages drop `api` and `client`, which belong to `@localess/client` alone;
  `sdk` stays on `@localess/client` only, and `javascript` is gone. `@localess/astro`'s `withastro` lists it in the Astro integrations
  directory. It has no `astro-integration`, which would offer `astro add @localess/astro`, and that fails: the integration is a named export
  and needs options.

### Added

- **`@localess/cli` refuses to be installed next to the npm package `localess`**, which is not ours and has a `localess` command too: with
  both in a project, that package could answer `npx @localess/cli`. It is now an optional peer dependency with a range no version matches.
  npm stops with `No matching version found for localess@<0.0.0-0`; pnpm only warns, unless `strictPeerDependencies` is on. If you have it,
  run `npm uninstall localess`, then `npm install`.
- **`@localess/cli`: `schema pull --ts-extensions`** writes the imports between the generated files with their ending, `from './button.ts'`
  instead of `from './button'`. TypeScript with `moduleResolution: "nodenext"` refused the files before (`TS2835`), and Node.js could not
  run them directly. TypeScript needs `allowImportingTsExtensions` or `rewriteRelativeImportExtensions` for it. Without the option, nothing
  changes.
- **Every framework package prints how it is configured**: origin, space, the token's type (never its value), version, components, fallback,
  Visual Editor, cache and debug, each enabled, disabled or marked `(default)`, with a `⚠` on a likely mistake such as no component
  registered. `defineLocaless()` of React, Svelte and Vue, `localessClient()` of the same packages and Astro with the client's part, and
  Angular's `provideLocaless()` and `provideLocalessClient()` print it once in development, in the terminal on a server and collapsed in the
  browser's console, and in production with `debug: true` only. `@localess/react/vite`, the Nuxt module and the Astro integration print it
  in the terminal when the dev server or a build starts.
- **`@localess/client`: `logLocalessConfig()`** and its type `LocalessConfigMessage`, the message above, for framework packages.
- **`@localess/live-preview`: live edits carry what they point to.** The Visual Editor of Localess 5 sends each `input` and `change` with
  the `links`, `references` and `assets` of the edited data, so a link, reference or image picked in the editor can resolve before it is
  saved. The two event types have them, all optional (type `LiveEdit`). New `applyLiveEdit(document, edit)` returns the fetched document
  with the edit's data and maps; a map the page did not ask for (no `resolveLink`, …) is not added, so the preview shows what visitors would
  see.
- **A link, reference or image picked in the editor shows before it is saved** in `@localess/react`, `@localess/vue`, `@localess/nuxt`,
  `@localess/svelte` and `@localess/angular`. `LocalessDocument` (`<ll-document>`) applies the links, references and assets an edit carries,
  for the ones the document was fetched with; before, a new link led to `/not-found` and a new reference was missing until the page was
  fetched again. The packages export `applyLiveEdit` and `LiveEdit` for pages that subscribe to a document's edits themselves (Nuxt: import
  them from `@localess/vue`). In Next.js an edit is sent to a Server Action, whose body is limited to 1 MB unless
  `experimental.serverActions.bodySizeLimit` raises it. Angular's `<ll-document>` has a `content` signal in place of `contentData`.
- **`@localess/astro`: the same with `livePreview`, once the page applies the edit.** `getLivePayload` returns the edit's `links`,
  `references` and `assets` next to its `data`: replace `content = { ...content, data: preview.data }` with
  `content = applyLiveEdit(content, preview)`, also exported.
- **`Content.links`, `references` and `assets` are `{}` when asked for and empty**, as Localess 5 now answers them; before, an empty one was
  left out as if it had not been asked for.
- **`@localess/richtext`: `parseMarkdownToRichText` converts tables, images, line breaks and underlines.** The Localess Markdown editor
  keeps them, but a site showed `![alt](src)` and `<u>word</u>` as source text, a table as a line of words per row, and a line break as a
  space. New nodes `table`, `tableRow`, `tableHeader`, `tableCell`, `image` and `hardBreak`, with types `LocalessRichTextImageAttrs` and
  `LocalessRichTextTableCellAttrs`; `renderRichTextToHtml` renders them, and `renderers` and `attributes` take their names. An image's `src`
  is checked as a link's `href` is; one that is refused renders as its `alt`.
- **Every framework package: images, line breaks and tables**, of a rich text field and of parsed Markdown. `LocalessRichText` renders the
  new nodes, inside a link too, and `components` and `attributes` take their names. React gets `colSpan` and `rowSpan`, and Svelte's
  `attributes` are typed as those of an `<img>`, `<table>`, `<th>` and `<td>`. An image that is alone in its paragraph has no `<p>` around
  it, so a component for it can render a `<figure>`.
- **Rich text: an image can show an asset of the space**, stored as a reference: an `image` node with `attrs.asset`
  (`{ kind: 'asset', uri }`) instead of `src`. The rich text editor of Localess 5 stores the images picked from the library this way.
  `LocalessRichText` in every framework package (and Vue's composables and Angular's pipe) gives it the asset's address in your space, with
  nothing to set up. The new `assetLink` option replaces that address, e.g. to add transform parameters, and a component for `image` gets
  the `asset` next to `src`, for a `srcset`.
  - `renderRichTextToHtml`, `buildRichTextTree` and `normalizeInput` have no default: pass `assetLink: client.assetLink`. Without an address
    the image renders as its `alt` text, with a warning in development.
  - `ContentRichText`'s `attrs` can hold a `ContentAsset`, also in the types `localess type generate` writes. `LocalessRichTextImageAttrs`
    has `asset?`, and its `src` is optional. New type `LocalessRichTextAssetLink`; new fixtures `richTextAssetFixtures`.
- **`@localess/richtext`, for renderers of other frameworks:** `isInlineNode()`, and `buildMarkTree()` takes images and line breaks too
  (`MarkTreeNode`); `normalizeInput(input, { withKeys: true })` arranges tables and images for rendering; `richTextFixtures` covers the new
  nodes.
- **Rich text: `h1` to `h6` override one heading level**, in `components`, `renderers` and `attributes`, next to `heading` for every level.
  A component or renderer of the level is used before `heading`; attributes of both apply, and the level's win.
- **Rich text: `attributes` adds classes and other attributes to the default elements**, in every package: `LocalessRichText`,
  `renderRichText`, `renderRichTextToHtml`, the Vue composables and Angular's `ll-rich-text` and `llRichText` pipe (second argument). Until
  now a class on a link meant replacing the whole tag. `attributes={{ link: { class: 'link' }, heading: ({ level }) => ({ class: … }) }}`:
  an object per node or mark type, or a function of the element's props. A class is added to the editor's, any other value replaces it,
  `null` or `undefined` leaves the attribute out. React also takes `className` and its own attribute names, Vue anything it can bind. New
  types: `LocalessRichTextAttributes`, `LocalessReactRichTextAttributes`, `LocalessVueRichTextAttributes`; new `resolveAttributes()`,
  `mergeAttributes()`, `resolveOverride()`, `buildRichTextTree()` and `richTextAttributesFixtures` in `@localess/richtext` for renderers of
  other frameworks.
- **`playgrounds/vue-spa`, `playgrounds/svelte-kit-spa`, `playgrounds/react-spa` and `playgrounds/angular-spa`:** browser-only apps that
  read Localess with a Public token, with Vite and vue-router, SvelteKit's SPA mode, Vite and React Router, and the Angular CLI without
  `zone.js`. `vue-spa` registers its components with `@localess/vue/vite`'s `componentsDir`. `npm run test:playgrounds` checks that their
  builds read nothing from Localess, and `npm run test:browser` checks every page they render, their missing page and their message when
  Localess is down.
- **`playgrounds/svelte-spa`:** a browser-only Svelte app with Vite alone, without SvelteKit: `@localess/svelte/vite`'s `localess()`, a
  Public token in the browser, and a small router of its own. `@localess/svelte`'s `docs/vite.md` describes it.
- **`playgrounds/react-router-spa` and `playgrounds/tanstack-start-spa`:** the SPA modes of React Router (`ssr: false`) and TanStack Start
  (`spa: { enabled: true }`), with the `localess()` Vite plugin and route loaders that read Localess in the browser with a Public token.
  `@localess/react`'s `docs/react-router.md` and `docs/tanstack-start.md` describe them.
- **`playgrounds/next-spa`:** Next.js as a browser-only app: `output: 'export'` writes one page, which renders the site in the browser with
  a Public token. `docs/nextjs.md` explains when to prefer Server Components or a static export.
- **`playgrounds/nuxt-spa`:** Nuxt without server rendering (`ssr: false`), generated as one empty page for a static host. The browser reads
  Localess with a Public token from `runtimeConfig.public`, as `@localess/nuxt`'s `docs/nuxt.md` describes.
- **`playgrounds/analog-spa`:** AnalogJS without a server (`ssr: false`), with a Public token in `app.config.ts`. `@localess/angular`'s
  `docs/analog.md` and `docs/angular-cli.md` describe browser-only apps.
- **`schemaTypeName(id)` in `@localess/model`, re-exported by `@localess/react`:** the name Localess gives a schema's types and components
  (`hero-banner` → `HeroBanner`), by which the framework packages match a component file to a schema.
- **`@localess/svelte/vite`: components from a folder, as in React and Vue.** `localess({ origin, spaceId, componentsDir, … })` in
  `vite.config.ts` registers every `.svelte` file of the folder and generates the `defineLocaless()` call, which `import 'virtual:localess'`
  in the root layout runs. It takes `enableSync`, `debug`, `components` and `fallbackComponent` too, and prints the configuration in the
  terminal. `@localess/svelte/vite/virtual-modules` holds the types, and `@localess/svelte` exports `schemaTypeName`. Vite is an optional
  peer dependency. Calling `defineLocaless()` yourself works as before, and can read its settings when the server starts.
- **`@localess/vue/vite/virtual-modules`: types for `virtual:localess`.** Add it to `compilerOptions.types`, as with
  `@localess/react/vite/virtual-modules`, instead of declaring the module in your own `.d.ts`. A types-only entry: there is nothing to
  import at run time.
- **`@localess/vue` exports `LocalessRichTextInput`**, the type of `LocalessRichText`'s `content`, for a component of yours that wraps it.
  The other framework packages already did.
- **`@localess/astro` exports `LocalessRichTextRenderers` and `LocalessRichTextHtmlOptions`.** They type the `renderers` and the options of
  `renderRichTextToHtml`.
- **Asset URLs without a token: `localessAssets` in `@localess/client`.** Asset URLs carry no token, so
  `localessAssets({ origin, spaceId })` now returns `assetLink`, `assetOriginalLink` and `assetDownloadLink` with no client;
  `LocalessClient` extends its `LocalessAssets` type and builds the same URLs.
- **`findReference` and `findAsset`, next to `findLink`, now defined in `@localess/model`.** `findReference<T>(references, reference)`
  returns the referenced document typed `Content<T>`, and `findAsset(assets, asset)` the asset's `AssetMetadata`; both return `undefined`
  for an empty field or a target the map does not hold, replacing the index lookups (`references?.[uri]`) the docs showed. `findLink` moved
  from `@localess/client` to `@localess/model`, which `@localess/client` re-exports, so existing imports keep working. Every framework
  package exports all three: `@localess/svelte` and `@localess/astro` did not export `findLink` before, `@localess/nuxt` auto-imports them,
  and `@localess/angular`'s `SchemaComponent` gains `findReference(reference)` and `findAsset(asset)` methods. All three helpers check the
  map with `Object.hasOwn`, so a `uri` such as `toString` misses instead of returning an `Object.prototype` member. `@localess/model` now
  ships these pure functions besides its types (ADR 009 amendment).
- **A block whose schema has no component can render nothing: `fallbackComponent: false`**, in every framework package
  (`withLocalessComponents(components, false)` in `@localess/angular`). No message and no console warning, for a site that would rather
  leave out a block added in Localess after it was built than show visitors its schema name.
- **`@localess/nuxt`: a `fallbackComponent` option**, the component a block whose schema has no component renders instead of the "could not
  find component" message, as `@localess/vue`'s plugin already allowed. It is a path like a `components` entry (`#Name` for a named export);
  the build fails when the file does not exist.
- **`@localess/nuxt`: `findLink` is auto-imported**, like `localessEditable`, so a schema component resolves a link field without importing
  it from `@localess/vue`.
- **`@localess/nuxt`: a `version` option**, as the other framework packages have. `version: 'draft'` in `nuxt.config.ts` makes
  `useLocalessServerClient()` read the latest drafts (with a Preview `token`), so a preview deployment no longer passes `version: 'draft'`
  on every call; a call's own `version` still overrides it. It goes to the private runtime config only, where `NUXT_LOCALESS_VERSION=draft`
  sets it when the server starts, so one build serves the public site and the preview deployment.
- **Every package exports every `@localess/model` type.** `@localess/client`, `@localess/schema` and each framework package (React's `/ssr`
  and `/rsc` too) re-export the whole model unchanged, with `export type * from '@localess/model'`, where each used to pick a different
  subset: `AssetMetadata`, `Locale`, `Space` and the `Schema*` types were missing from some. Import them from the package you already use;
  the names and shapes are the ones `@localess/model` declares.
- **`@localess/cli`: the npm update check can be switched off, and is off in CI.** Every command asked `registry.npmjs.org` for a newer CLI,
  in CI too, where the "Update available" box is noise (CI installs from the lockfile) and a runner without npm access waited up to 3
  seconds per command. The check is now skipped, with no request, when `LOCALESS_SKIP_UPDATE_CHECK` or `NO_UPDATE_NOTIFIER` is set, or `CI`
  is set to anything but `false` or `0`; `--verbose` says which.
- **Every framework package passes the content's `locale` to schema components.** `LocalessDocument` (React's core, `/rsc` and `/ssr`; Vue,
  Svelte, Astro; Angular's `<ll-document>`) passes `document.locale`, the locale the API resolved, as a `locale` prop (Angular: input) next
  to `links`, `references` and `assets`; `LocalessComponent` (Angular: `[llComponent]`) takes it and passes it on, and `LocalessSchemaProps`
  / `SchemaComponent` declare it. Pass it down to nested blocks as you pass `links`, to format dates and numbers. Angular sets it only on a
  component that declares a `locale` input.
- **`@localess/schema`: `validate()` checks enum values as Localess does**: a `value` used twice in one enum is an error
  (`enum/duplicate-value`), and a `name` with spaces around fails `enum/invalid-value-name`. A `name` used twice (`enum/duplicate-name`) and
  an `enum` without values (`enum/no-values`) are warnings.
- **`@localess/schema`: `validate()` warns about a `node` no other schema lists** (`schema/unused-node`): editors can add a `node` only
  through a `schema`/`schemas` field. A warning, so `ok` stays `true` and `schema validate` and `schema push` print it without failing: a
  schema that is only in Localess may list it.
- **`@localess/schema`: `validate()` refuses a `previewField` of a kind Localess can't preview** (`schema/preview-field-kind`): only `text`,
  `textarea`, `number`, `color`, `date`, `datetime`, `boolean`, `option` and `options` fields can be one. `schema validate` now reports it
  offline; before, only `schema push` and `schema diff` did.
- **`@localess/react`, `@localess/vue`, `@localess/svelte` and `@localess/astro` export `LocalessNetworkError`**, the error of a request
  that never reached Localess or that your `signal` cancelled (`aborted`), next to `LocalessApiError`. In React, every entry point but
  `/vite` has it. Nuxt apps import it from `@localess/vue`.
- **`@localess/vue`, `@localess/svelte` and `@localess/astro`: the client's types are exported**, as in React: `ContentFetchParams`,
  `LinksFetchParams`, `TranslationFetchParams`, `ICache`, `LocalessRetryOptions` and `LocalessFetchInit`. A cache or retry options of your
  own, or a function that wraps the client, no longer needs an import from `@localess/client`.
- **`@localess/react`: `localessCacheTags`, `LocalessFetchInit`, `LocalessCacheTarget`, `ICache` and `LocalessRetryOptions` are exported**
  from every entry point, so a Next.js route that calls `revalidateTag` builds the same tags the client gave the request
  (`fetchInit: { next: { revalidate } }`). The React docs now cover Next.js caching, every client option, 404 pages, catch-all routing, a
  complete TanStack Start and React Router route, and the headers the Visual Editor needs to frame a site.
- **Agent docs: `AGENTS.md` and `docs/` in each package, wired into your project by `localess agents-md`**
  ([ADR 014](docs/decisions/014-agent-docs-in-packages.md)). They replace the `SKILL.md` of 4.x (see Breaking).
  `npx @localess/cli agents-md` writes a managed block into your project's `AGENTS.md` with the rules and doc index of every installed
  `@localess/*` package, and creates `CLAUDE.md` with `@AGENTS.md` for Claude Code; `--check` fails CI when the block is stale after an
  upgrade. The docs of `@localess/react` (Next.js, React Router, TanStack Start, Vite), `@localess/angular` (Angular CLI, AnalogJS),
  `@localess/vue` (Vite, Nuxt), `@localess/nuxt`, `@localess/svelte` (SvelteKit, Vite) and `@localess/astro` have one file per framework,
  with a complete example of each mode it has: SSR, SSG and SPA. The READMEs are now overviews that link to the docs, which also cover what
  4.x never described: rendering modes, drafts, 404 pages, locales in the URL, prerendering, caching, and the headers the Visual Editor
  needs to frame a site.
- **`@localess/vue`: `findLink` is exported**, as in `@localess/react`, so a schema component resolves a link field without importing
  `@localess/client`.
- **`playgrounds/nuxt-ssg`:** the Nuxt playground prerendered with `nuxt generate`, listing every published document in the
  `prerender:routes` hook. `@localess/nuxt`'s `docs/nuxt.md` shows the pattern.

### Fixed

- **Rich text: warnings meant for development showed in the browser of every visitor**, in a production build too: an image of an asset
  without an address, an element the SDK does not know, and what a parser left out (`@localess/richtext`, `@localess/react`,
  `@localess/vue`, and the packages that render through them).
- **`@localess/astro`: `getLivePayload(Astro, …)` did not type-check in a site that declares its own `App.Locals`** (`TS2345`, "has no
  properties in common"). It takes any `locals` now.
- **`@localess/react`: `resolveAsset`, `resolveAssetOriginal` and `resolveAssetDownload` returned the bare asset id before `localessInit()`
  ran**, which a browser requests relative to the page. They return `''` now, as for an empty field.
- **Rich text: a custom renderer did not apply inside itself.** With a custom `bulletList`, a list inside a list rendered as a plain `<ul>`;
  nested blockquotes and list items too. A renderer now applies at every depth, in every package.
- **`@localess/react/rsc`: a client component for a rich text type next to a server-side one failed the render** with "Functions cannot be
  passed directly to Client Components", because every renderer was passed the whole map.
- **`@localess/vue`: a custom rich text renderer put `type` and other node fields on its root element** as attributes, such as
  `<a type="link">`, unless it declared them.
- **`@localess/astro`: with `livePreview`, an edit of one document undid the live edits of another.** Each edit sent only the document it
  belonged to, and the server keeps nothing between requests, so on a page rendering several documents (a shared header and the page), an
  edit of one rendered the others as published again. The page now sends the latest draft of every document edited since it loaded, and
  `getLivePayload(Astro, documentId)` returns the draft of each. Its signature is unchanged.
- **`@localess/react`: the client-side `LocalessDocument` kept showing the first document it was given.** It copied `document.data` into
  state on its first render only, so when a router gave the same component a new document, as React Router and TanStack Router do when a
  link leads to another page of the same route, the old page stayed on screen, with the new page's links and assets. It now renders the
  document it is given, and a live edit applies until it is given another one. Next.js App Router mounts a new page, so it did not show
  there.
- **`@localess/react/rsc`: a page reached by client-side navigation in the Visual Editor missed the edits sent before it.** Each
  `LiveEditListener` loaded the sync script and listened on its own, so it heard only the edits sent after it mounted. When the editor had
  already sent an edit of the next page's document, the page opened with its published content until the next edit. The listeners on a page
  now share one sync controller, which keeps each document's latest edit, and a listener that mounts after its document was edited runs the
  Server Action with that edit at once.
- **`@localess/react` builds with Next.js's webpack bundler** (Next.js 13–15, or `next build --webpack`). A Server Component that imported
  `@localess/react/rsc`, or the root entry, failed with "You're importing a module that depends on `useEffect` into a React Server Component
  module": the client-side `LocalessDocument` uses React hooks but had no `'use client'` directive. It has it now. Turbopack never checked.
- **`@localess/react`, `@localess/vue` and `@localess/astro` no longer carry their own copy of `@localess/model`**, and `@localess/astro`
  none of `morphdom`. Each listed them in `dependencies` but left them out of the build's externals, so the bundler copied them into `dist`
  (`dist/model/dist/index.js`, `dist/node_modules/morphdom/…`). An app then loaded `findLink`, `findReference` and `findAsset` twice, and
  the installed version of `@localess/model` did not decide which code ran. They now import both, and the pack smoke test fails a tarball
  that ships a dependency.
- **`@localess/svelte`: its types failed under `moduleResolution: nodenext`.** The built files imported `./client`, `./models` and the rest
  without an extension, which Node's ESM resolution, and TypeScript's `nodenext` with it, does not allow. They are now fully specified
  (`./client.js`), as SvelteKit's packaging docs require. The declarations also name each component's `.svelte.js`
  (`'./components/LocalessComponent.svelte.js'`): `svelte-package` emits `'./components/LocalessComponent.svelte'`, which `nodenext`
  resolved to Svelte's generic `*.svelte` module rather than `LocalessComponent.svelte.d.ts`, so the components lost their props types and
  `escapeAttr`, `escapeHtml` and `sanitizeUrl` were `any` (an error in the package's types when `skipLibCheck` is off). `nodenext` and
  `bundler` now type everything the same.
- **`@localess/angular` declares the Node.js versions it supports** (`>= 24.0.0`), as the other packages do, so npm warns on an older
  Node.js.
- **Every package: the tarball had no license text.** npm adds a `LICENSE` only from the package's own folder, and there was one at the
  monorepo root alone, so each package said `"license": "MIT"` without the notice the MIT license asks to ship with every copy. Each package
  now has its own `LICENSE`, and the pack smoke test fails a tarball without one. The License section of each README now links it; nine sent
  readers to the Localess platform's repository instead.
- **Every package: npm's Homepage link opened the monorepo.** It now opens the package's own folder, with its README and `docs/`.
  **`@localess/angular`** also names its folder in `repository.directory`, as the others did.
- **`@localess/model`: `findLink` returned `'no-type'` for a link type it did not know.** That is a relative href, so on `/blog/hello` the
  link went to `/blog/no-type`. A link whose `type` is neither `url` nor `content` (one a newer Localess adds, or malformed content) now
  gives `'#'`, as a missing or unsafe URL does.
- **`@localess/model`: `findLink` threw on an empty link field.** It took only a `ContentLink`, so an optional link field left empty threw
  `TypeError: Cannot read properties of undefined`, while `findReference` and `findAsset` return `undefined` for an empty field. It now
  takes `ContentLink | undefined` and returns `'#'` for an empty field, in every package that re-exports it, and in `@localess/angular`'s
  `SchemaComponent.findLink` and `llLink` pipe. The editor stores a link field left empty as a link with no target,
  `{ kind: 'link', type, target, uri: null }`: with the URL type it gave `'#'`, but with the content type `'/not-found'`, the href of a
  deleted or unpublished document, so an empty link sent readers to the 404 page and showed as broken to link checkers. Both now give `'#'`;
  `'/not-found'` stays for a link whose target `links` does not hold. To render no link for an empty field, check `link?.uri`: the field
  itself is an object, so `data.cta && …` does not catch it.
- **Every package: an empty asset field gave the URL `…/assets/null`.** Localess served an asset field left empty in the editor as
  `{ kind: 'asset', uri: null }` (or with no `uri`), until it began to leave such a field out, and documents published before still serve
  it. `assetLink`, `assetOriginalLink` and `assetDownloadLink` (`@localess/client`), `resolveAsset`, `resolveAssetOriginal` and
  `resolveAssetDownload` (`@localess/react`, `@localess/svelte`, `@localess/vue`, `@localess/nuxt`, `@localess/astro`), and
  `@localess/angular`'s `llAsset`, `LocalessAssetService` and `SchemaComponent.assetUrl` built `…/assets/null` or `…/assets/undefined` from
  it, a broken image. They now return `''` for an empty field, and also take one left out (`undefined`), as `findLink` does; an invalid
  transform parameter still throws. The `uri` of `ContentAsset`, `ContentLink` and `ContentReference` stays typed `string`, as Localess
  serves it now: to render nothing for an empty field, check `data.image?.uri`.
- **`@localess/react` and `@localess/astro`: the `resolveAsset` example read alt text the asset field does not hold.** Its JSDoc showed
  `alt={data.heroImage.alt}`, but a `ContentAsset` has only `kind` and `uri`, so the alt was always `undefined` and the example failed to
  type-check. It now reads it from the asset's metadata, `findAsset(assets, data.heroImage)?.alt ?? ''`, and renders the image only when
  `data.heroImage?.uri` is set. The `@localess/react` README's example checked `data.image`, which is an object even when empty; it now
  checks `data.image?.uri`.
- **`@localess/angular`: `LocalessContentService` handed one slug's content to every read of that slug.** It passed server-fetched content
  to the browser through `TransferState` under a key of the slug (or id) alone, and read that key on the server too. A second read of the
  slug in one render, in another locale or with other `resolve*` flags, got the first read's content: the server HTML showed the wrong
  locale, or content without `links`, so every content link was `/not-found`. Two reads in parallel wrote one key, so the browser could
  hydrate one with the other's content, and even an identical second read removed the key, so the browser fetched again. Keys now hold the
  method's arguments, in any order (as `links()`' did), and only the browser reads them, once each. On the server an identical read is
  served by the client's cache.
- **`@localess/angular`: the browser fetched translations again after an SSR or prerendered page.** `LocalessTranslationService.fetch()` did
  not use `TransferState`, so hydration requested the translations the server had already rendered with, and with a secret token on the
  server, the browser fetched with its own. It now hands them over as `LocalessContentService` does: the server writes them under a key of
  the locale and the params, and the browser reads that key once.
- **`@localess/angular`: every server-rendered or prerendered page took about 3 seconds longer.** `LocalessClientService` fetched inside the
  Angular zone, and Node's `fetch` leaves a 3-second timer behind each response, which zone.js counts as pending work, so SSR waited for it
  after the data had arrived. Fetches now run outside the zone, inside a `PendingTasks` task, so the page is sent as soon as its data is in.
  Zoneless apps also gain from it: SSR now waits for every fetch through `LocalessClientService`, not only those inside a `resource()`. In
  the `angular-ssr` playground, 84 requests took 250 s before and 1.1 s after; the `angular-ssg` build, 20 s before and 2.5 s after.
- **`@localess/astro`: a sync script that failed to load was an unhandled promise rejection.** The script the integration adds to each page
  for `enableSync` and `livePreview` had no `catch`, so a blocked or unreachable `origin` showed as `Uncaught (in promise)` in the browser
  console. It now logs `[Localess] Failed to load sync script.`, as the other framework packages do.
- **`@localess/live-preview`: calling `init` again with sync off left it on.** A sync controller ignored a falsy `enableSync`, so a second
  `localessInit` in `@localess/react`, `@localess/vue` or `@localess/svelte` replaced the client and the component registry but kept live
  editing on (React documents that a second call overwrites all of its state). It now turns sync off: subscriptions made through the
  controller are removed, the edits it kept are forgotten, and `ready()` resolves at once. Calling `init` again with sync on also no longer
  tracks the editor's edits twice.
- **`@localess/live-preview`: a failed sync script load was never retried.** `loadLocalessSync` kept the rejected load and its `<script>`
  tag for the life of the page, so every later call, and every framework package component that mounted afterwards, got the same failure. A
  failed load now removes its tag, and the next call loads the script again, for example when React's `/rsc` `LocalessDocument` mounts
  again, or a sync controller's `init` is called again.
- **`@localess/richtext`: `parseMarkdownToRichText` showed `&lt;`, `&gt;` and `&amp;` as written.** The Localess Markdown editor writes `<`,
  `>` and `&` in text that way, so `a < b` showed as `a &lt; b` on the site.
- **`@localess/richtext`: `parseMarkdownToRichText` read `_` inside a word, and `*` between spaces, as emphasis.** `snake_case_name` and
  `https://example.com/a_b_c` lost their underscores, and `2 * 3 * 4` its asterisks. Emphasis now opens and closes where CommonMark says.
- **`@localess/richtext`: `parseMarkdownToRichText` misread escapes, code spans and link targets.** It reads what the Localess Markdown
  editor writes, and agrees with CommonMark, for these:
  - `# C#` lost its last `#`. Only `#`s after a space close a heading, and `# C \#` keeps its own.
  - `\` escapes any ASCII punctuation, in a link's address too: `\=` and `\"` showed the backslash.
  - A code span ends at a run of backticks as long as the one that opened it, so code can hold a backtick, and loses one space on each side.
    One of three backticks or more at the start of a line no longer opens a code block. A `*` or `]` inside code no longer ends the bold
    text or the link around it.
  - `[x](</a)b>)` and `![x](/a.png "a) b")` were cut at the first `)`.
- **`@localess/richtext`: `parseMarkdownToRichText` lost a paragraph that repeated the heading before it** (`# Title`, then `Title`).
- **`@localess/richtext`: `parseMarkdownToRichText` turned an image into a link.** `![alt](src)` gave the text `!` and a link to the image
  file labelled `alt`. It is an image now, also inside a link label (`[![badge](/b.svg)](https://x.com)`).
- **`@localess/richtext`: `parseHtmlToRichText` ended the outer element at the end tag of a nested one.** In
  `<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>`, the inner `</ul>` closed the whole list and `c` landed in a second one; nested quotes
  and marks broke the same way.
- **`@localess/richtext`: both parsers gave documents that break the editor's content rules.** The editor opened them, and then threw, for
  example at Enter in a list item that starts with a heading. A list item now starts with a paragraph, if only an empty one, which is not
  rendered before another block; an empty quote holds one too, and a text has each mark once. For HTML, a block in a `<p>` ends it, blocks
  in a heading become its lines, a list directly in a list goes in the item before it, an `<li>` without a list gets one, an empty list is
  dropped, and the end tags of `p`, `li`, `tr`, `td` and `th` may be left out (`<p>a<p>b`).
- **`@localess/richtext`: `parseHtmlToRichText` left text nodes directly in the document.** Inline content outside any block
  (`hello <b>world</b>` gave a paragraph and then a bare bold text node), and the text of an unwrapped `<table>` or `<div>`, ended up in
  `doc.content` next to the blocks, which the Localess editor never produces. Each run of adjacent loose text now becomes one paragraph, a
  block-level wrapper (`div`, `section`, a table cell, …) ends its paragraph so `<div>a</div><div>b</div>` gives two instead of `ab`, and
  whitespace between blocks no longer becomes text. HTML the renderer produces parses exactly as before.
- **Rich text threw on some malformed content, in every framework.** A `null` (or any value that is not a node) inside a `content` array, a
  `text` node without `text`, or a `null` in a text node's `marks` threw a `TypeError` from `@localess/richtext`'s `renderRichTextToHtml`
  (behind Astro's, Svelte's and Angular's `LocalessRichText`) and from `@localess/react`'s and `@localess/vue`'s `renderRichText` (behind
  theirs, and Nuxt's), though the renderer is documented never to throw. Such entries are now skipped, a missing `text` renders as empty
  (Vue rendered a space), and a `content` that is not an array renders nothing (a string was walked character by character). The guards are
  in the shared helpers: `normalizeInput` drops entries that are not nodes (at every depth with `withKeys: true`, where it also makes
  `content` an array), and `buildMarkTree` reads a missing `text` as `''` and drops marks that are not marks.
- **`@localess/astro`: `resolveAsset()` threw "No client found" in a hydrated component** (`client:*`), which then disappeared from the
  page, and in a `<script>`. It now works on the server and in the browser.
- **`@localess/astro`: no client in an endpoint until a page had been rendered.** `getLocalessClient()` threw "No client found" when an API
  route was the server's first request. The client your app creates is there in every server file.
- **`@localess/astro`: the `components` option rejected the paths it reads.** It was typed `Record<string, AstroComponentFactory>`, while
  the integration reads each value as a component path relative to `componentsDir`, as the docs say, so
  `components: { HeroSection: 'sections/Hero' }` failed type-checking in an `astro.config.mjs` with `// @ts-check` (as Astro's templates
  have) or an `astro.config.ts`. It is now `Record<string, string>`. An imported component never worked there: a config file cannot import
  an `.astro` file.
- **`@localess/nuxt`: installing a project failed without its environment variables.** Nuxt projects run `nuxt prepare` as `postinstall`,
  and the module stopped it when `origin` or `spaceId` was missing, so `npm install` failed in a fresh clone or a CI job without a `.env`.
  `nuxt prepare` no longer checks the configuration; `nuxt dev` and `nuxt build` still do.
- **`@localess/nuxt`: every build printed warnings about our packages**, such as
  `"findAsset", "findLink" and "findReference" are imported from external module "@localess/model" but never used`. They were harmless.
  Nitro now bundles every `@localess/*` package, not `@localess/vue` alone.
- **`@localess/nuxt`: `h3` was missing from its `dependencies`.** The module imports it for the DevTools tab, so it failed to load with
  `Cannot find package 'h3'` where a package manager lets a package reach only what it declares (pnpm with `hoist: false`). The check of the
  packed packages now fails when a package imports one it does not declare.
- **`@localess/nuxt`: a wrong `version` was dropped silently.** With `NUXT_LOCALESS_VERSION=drafts` a preview deployment showed published
  content without a word. The server client now warns, naming the value.
- **`@localess/nuxt`: an app's own `runtimeConfig.localess` and `runtimeConfig.public.localess` were replaced.** Their keys are now kept.
  For a key the module also has, the option under `localess` wins, and an option that is not set leaves the app's value.
- **`@localess/nuxt`: an invalid `cacheTTL` was dropped silently.** A value that is neither seconds nor `false` (such as
  `NUXT_LOCALESS_CACHE_TTL=off`, or a negative number) left the server client caching for the default 300 seconds without a word. It now
  warns, naming the value. The docs said a `NUXT_` variable cannot set `cacheTTL` to `false`; it can, because Nuxt parses
  `NUXT_LOCALESS_CACHE_TTL=false` as `false`, and the docs now say so.
- **`@localess/nuxt`: a build without a token failed, though the docs said to set tokens at run time.** The module threw when no token was
  in `nuxt.config.ts`, so one supplied only where the server runs, through `NUXT_LOCALESS_TOKEN`, could not be used. The build's
  configuration message now says so instead, and `useLocalessServerClient()` throws when called without a token, naming both ways to set
  one. A missing `origin` or `spaceId` still fails the build.
- **`@localess/nuxt`: without a public token, every `LocalessComponent` rendered "could not find component".** The runtime plugin skipped
  `@localess/vue`'s setup, which holds the component registry, without it. It now always runs, and needs none.
- **Two component files for one schema: the SDKs disagreed on which one renders, and none warned.** With `blocks/Hero.vue` and
  `sections/Hero.vue`, `@localess/nuxt` kept the first and the `@localess/react`, `@localess/vue` and `@localess/astro` Vite plugins the
  last. All of them now keep the first in path order and warn, naming the schema, the file used and the file ignored: `@localess/nuxt`
  during the build, the Vite plugins when the registry loads. A `components` entry still replaces any file, without a warning. The Nuxt
  DevTools panel marks each file left out as "not registered".
- **`@localess/cli`: `translation diff -f nested` compared a number, `null` or a list as text.** It turned every leaf of a nested file into
  a string (`5` → `"5"`, `null` → `"null"`, `["a","b"]` → `"a,b"`), so the diff passed a file that `translation push` refuses, and a flat
  file with the same values already failed diff. Both commands now read a nested file the same way, and diff exits `2` with
  `Values must be strings: …` naming those keys.
- **`@localess/cli`: `schema pull --print-width` took any value.** `abc` became `NaN` and `0` or `-5` a width nothing fits in, so every
  `defineField(...)` silently wrapped to one property per line; `100px` passed as `100`. It now takes a positive whole number only, and
  anything else exits `1` with `option '--print-width <n>' argument 'abc' is invalid. Expected a positive whole number.` before any request.
- **`@localess/cli`: `type generate` typed a block field that allows no schema as `unknown`.** A `schema` or `schemas` field with an empty
  `schemas` list is now `{ _id: string; _schema: string }` (a list of it for `schemas`), the shape every block has and what
  `@localess/schema` infers for the same field, so its `_schema` can be read without a cast.
- **`@localess/cli`: `type generate` ordered fields by the machine's locale.** Fields were sorted with `localeCompare`, so the same schema
  gave a different file on a Danish machine (`aa` sorts as `å`, after `z`), a Lithuanian one (`y` before `i`) or an Estonian one (`z` after
  `s`), and a `type generate` + `git diff --exit-code` check failed between a developer and CI. Fields are now sorted by code unit, as
  everything else the CLI writes. **One-time diff:** field names that differ by case or `_` (`aB`, `a_b`, `aa`) may swap places the first
  time you regenerate committed types.
- **`@localess/client`: a cache entry expiring mid-read came back as `undefined` content.** The client asked the cache `has(key)` and then
  `get(key)`; an entry that expired between the two (or a shared cache another process evicted) made the call resolve to `undefined` instead
  of fetching. The client now reads with `get` alone and fetches when it returns `undefined` or `null` (what a Redis-backed `get` returns
  for a missing key). `has` stays on `ICache`, so custom caches keep compiling; the client just no longer calls it.
- **`@localess/client`: a call can ask for `version: 'published'`.** The fetch params took `'draft'` only, so their documented "overrides
  the version set in the client options" worked one way: a client created with `version: 'draft'` (a preview site) could not read what
  visitors see. `getLinks`, `getContentBySlug`, `getContentById` and `getTranslations` now take `version: 'draft' | 'published'` (the new
  `ContentVersion` type), and a call's own version wins either way.
- **`@localess/client`: a request cancelled through its `signal` was reported as a network failure.** It printed the red "Localess Network
  Error … Check that the origin is correct" box, and an abort during the wait before a retry still waited it out (up to `maxDelayMs`). It
  now prints nothing, ends the wait at once, and sends no request for an already-aborted signal. It still rejects with a
  `LocalessNetworkError`, now with `aborted: true` (`false` for real failures) and the message "The request … was aborted", so `instanceof`
  checks keep working.
- **`@localess/client`: a `200` whose body is not JSON threw a bare `SyntaxError`**, with no hint and outside the documented errors: an
  `origin` pointing at the site, or a proxy answering with a login page, did that. It now rejects with a `LocalessApiError` (`body` is the
  text received, `hint` says to check `origin`) and is not cached. A body that fails while it is read (a dropped connection, a timeout
  mid-stream) is retried like a failed request, then rejects with a `LocalessNetworkError` instead of a raw `TypeError`/`TimeoutError`.
- **API errors show what Localess explained in `details`.** `@localess/client` dropped a text `details`, so a `404` said only "Resource not
  found"; the hint and the error box (`Details` row) now carry it, e.g. "This document has no published version… Publish it, or read
  version=draft with a preview token." `@localess/cli` showed no `details` at all; its error box now lists them: each reason a `schema push`
  was refused (`400 Referential integrity check failed`), the refused keys of a translation push, and each field a `400 Bad request body`
  refused, by path. At most 10 lines, then how many more.
- **`@localess/client`: the default cache grew without bound.** An expired entry was only dropped when its key was read again, and Localess
  answers an unknown locale with the default one, so each distinct `locale` or slug a visitor put in a URL (an SSR route passing it through)
  left a document in memory for good. `TTLCache` now holds at most 1,000 entries by default: each new entry drops the expired ones and, over
  the cap, the oldest. Pass `cache: new TTLCache(ttlMs, maxEntries)` for another cap; `TTLCache` also has a `size` getter.
- **`@localess/cli`: `schema pull` and `type generate` wrote files that didn't compile for some texts from Localess.** A description with a
  line break (Localess allows them) broke the string in `schemas/*.ts`; a description holding `*/` ended the comment early in
  `localess.d.ts`; an enum value with `'` or `\` (an import keeps any) broke the type's union. Strings are now escaped, and a multi-line
  description becomes one comment line per line.
- **`@localess/client`: in a browser, a failed request threw `ReferenceError: process is not defined`** instead of `LocalessApiError` or
  `LocalessNetworkError`, so `instanceof` checks (a `404` page, say) never matched. Printing the error box read `process` unguarded; the
  framework packages bundle the client for public tokens, where a bundler provides no `process`. The box is now printed without colour
  there, and a failure to print it can no longer replace the typed error.
- **`@localess/cli`: `schema pull` wrote files that could not load for ids JavaScript can not declare.** An id like `hero-banner` or
  `blog.post` became `export const hero-banner`, and `class` a reserved word. Every pulled const is now named by the schema's type name, as
  `type generate` names its type (`HeroBanner`, `BlogPost`, `Class`), and keeps its `id`. `type generate` turns `blog.post` into `BlogPost`
  (it wrote `Blog.post`). Both give `2`, `3`, … to a later id, in id order, whose type name another id takes, which a space imported from
  Localess 4.x may hold (`HeroBanner2`): the generated types compile.
- **`@localess/cli`: `schema pull` lost a schema whose file name another schema took.** Ids that differ only in case or where their humps
  fall (`Button` and `button`, `HeroBanner` and `heroBanner`) were written to one file, and a schema named `Index` overwrote the config's
  `index.ts`. Each schema now gets a file of its own: the later ids, in id order, get `-2`, `-3`, … (`button-2.ts`, `index-2.ts`).
- **`@localess/cli`: `schema pull` wrote files that could not load when schemas refer to themselves or to each other** (a `MenuItem` block
  listing `MenuItem`s): by-value references in a cycle read a definition before it existed
  (`Cannot access 'MenuItem' before initialization`). References within a cycle are now written as id strings, which `InferContent` resolves
  all the same.

## [4.1.0] - 2026-10-05

### Changed

- **`@localess/cli`: every platform-facing command now requires platform `4.1.0`.** The translation commands use 4.1.0 APIs
  (`delete-missing-key` / `delete-missing-value`, the `ids` array in push responses, the stored-values endpoint behind `--raw`); against a
  4.0.x platform `translation push` was rejected or failed after writing. The CLI now blocks before any API call instead. Bypass with
  `LOCALESS_SKIP_VERSION_CHECK=1`.

## [4.0.3] - 2026-10-04

### Breaking

- **`@localess/cli`: `translation push --type delete-missing` is replaced by `delete-missing-key` and `delete-missing-value`.**
  `delete-missing` deleted keys absent from the file **in every locale**, though the command is run per locale — so
  `push de --type delete-missing` with a `de.json` that lagged behind the source deleted those keys' English text too. `delete-missing-key`
  keeps that behaviour under a name that says so (and its preview, prompt and summary say "in every locale"); `delete-missing-value` removes
  only the pushed locale's values. `delete-missing` is no longer accepted. Needs a platform release with the same change.
- **`@localess/model`: `translatable` moved off `SchemaFieldBase`.** It now lives on the new `SchemaFieldTranslatable`, mixed into every
  field kind except `REFERENCE`/`REFERENCES`/`SCHEMA`/`SCHEMAS`, which the Studio editor never translates. Reading `field.translatable` on a
  `SchemaField` union now needs a `kind` narrowing or a `'translatable' in field` check. New `TranslatableSchemaFieldKind` type.
- **`@localess/schema`: `translatable` is rejected on `REFERENCE`/`REFERENCES`/`SCHEMA`/`SCHEMAS`**, at compile time and by `validate()`
  (`field/translatable-unsupported`). `localess schema pull` drops a leftover flag the server may hold on those kinds.
- **`@localess/schema`: `SCHEMA`/`SCHEMAS` fields must list their allowed schemas.** `schemas` is required by `defineField`/`defineSchema`,
  and `validate()` reports a missing or empty list (`field/missing-schemas`) and a ROOT schema in it (`field/schema-ref-is-root`) — the
  Studio editor offers exactly the listed NODE schemas, so such a field could hold no block. Type inference no longer treats an omitted list
  as "every NODE schema". `localess schema pull` writes `schemas: []` for a field the server holds without one, so the pulled file compiles
  and `validate()` flags it.
- **`@localess/astro`: `getLivePayload(Astro, documentId)` takes the id of the document it renders** (`content.id`), and returns the draft
  only for that document.

### Security

- **`@localess/client`: caller values were inserted into request URLs unencoded.** A slug passed straight from a visitor's URL — the common
  catch-all route pattern — could reshape the request: `../../schemas`, `../../links` or `../..` resolved to other endpoints of the space
  and sent the app's token there, returning their response (e.g. links to unpublished documents) as content; `?` or `#` in a slug cut the
  token off. Slugs are now encoded segment by segment, `id`, `locale`, `parentSlug`, `kind` and asset ids are encoded, and a slug with an
  empty, `.` or `..` segment is rejected as a `404` `LocalessApiError` without a request. `@localess/cli` encodes the locale of
  `translation push` too.

### Changed

- **`@localess/cli`: `translation diff` reports `Only in file` / `Different` / `Only in Localess`** instead of `Create` / `Update` /
  `Stale`, which assumed a push; it refuses a locale the space doesn't have and `--raw` with `--draft`, like `pull`.
  **`translation pull --format nested`** keeps child keys when a key is also a parent and warns about the dropped parent values, instead of
  failing or losing a value depending on key order.
- **`@localess/astro`: `enableSync` (without `livePreview`) now reloads after `save`/`publish`/`unpublish`** instead of on `change`. The
  editor sends a `change` every time the preview connects, so the page reloaded in a loop for as long as it was open in the Visual Editor
  (SSR and static output alike). A reload can't show unsaved edits anyway; use `livePreview` for those.
- **`@localess/live-preview`: the sync script's snackbars and console messages are off** unless `debug` is on. Every framework package
  passes its own `debug` option on.

### Added

- **`@localess/cli`: `translation diff --raw`** compares against the values stored for the locale, without fallback filling — exactly what
  `translation push` acts on.
- **`@localess/live-preview`: `LocalessSync` types `version` and `inEditor`**, which the sync script already exposes on `window.localess`.
  `inEditor` turns `true` once the Visual Editor answers the handshake.
- **`@localess/richtext`: `blockquote` and `horizontalRule` nodes**, matching the Studio editor, in the model, the HTML renderer and every
  framework renderer, and in the HTML and Markdown parsers (`>` quotes, `---` / `***` / `___` rules). The Markdown parser now reports pipe
  tables through the `unsupported` policy.
- **`@localess/cli`: `translation pull --raw`** pulls only the values stored for the locale, without filling gaps from the fallback locale —
  for files you edit and push back. Needs a platform newer than 4.0.0.
- **Live edits of one document: `localessSyncOnDocument(documentId, callback)`** in `@localess/react`, `@localess/vue` and
  `@localess/svelte`, and `LocalessSyncService.onDocument()` in `@localess/angular`. The `input`, `change`, `save`, `publish` and
  `unpublish` events have the `documentId` they belong to, and `enterSchema` has `root`.
- **`@localess/angular`: `localessSyncEvent()`**, the latest Visual Editor event of a type as a signal. `LocalessSyncService`'s `on()` and
  `onChange()` return a function that removes the subscription, and remove it themselves when the component that made it is destroyed.
- **`@localess/live-preview`: `loadLocalessSync()` takes `{ debug, sdk }`.** `sdk` is the package the page runs, which the editor can show.

### Fixed

- **`@localess/richtext`: blockquotes and horizontal rules were dropped** — quote text included — by every renderer.
- **Visual Editor: a document subscribed to after the preview connected missed the editor's current state.** The editor sends it once, as a
  `change`, right after connecting; a later subscriber — `useLocaless` (which subscribes once its fetch returns), a lazily mounted
  `LocalessDocument`, a page reached by client-side navigation — kept showing its fetched copy (e.g. published content instead of the draft,
  or without unsaved edits) until the next edit. `@localess/live-preview`'s `onDocument` (and so `localessSyncOnDocument` in React, Vue and
  Svelte) and Angular's `LocalessSyncService.onDocument` now replay the latest edit to a late subscriber.
- **A trailing `/` in `origin` was only stripped by `@localess/client`.** `@localess/angular`'s `IMAGE_LOADER` then no longer recognised
  asset URLs and silently dropped every transform — each `NgOptimizedImage` `srcset` entry pointed at the full-size original.
  `@localess/react`'s `resolveAsset` / `resolveAssetOriginal` / `resolveAssetDownload` and the sync script URL (`loadLocalessSync`, every
  framework) went through an extra redirect (`//api/…`, `//scripts/…`). All now strip it like the client; React's asset helpers also encode
  the asset id, matching `@localess/client`.
- **`@localess/client`: `MAX_DIMENSION` JSDoc said a size above the source upscales** — the API redirects to the source's own size instead,
  as `AssetTransformParams` already documented.
- **`@localess/cli`: `translation pull` of a locale the space doesn't have** silently saved the fallback locale's file; it now fails and
  lists the space's locales (when the token can read the space). `translation push --type update-existing` warns that a plain `pull` file
  holds fallback-locale text.
- **Visual Editor: an edit of one document was applied to every document on the page**, such as a shared header next to the page. Each
  `LocalessDocument` now applies its own document's edits only.
- **`useLocalessSync` in `@localess/vue` and the sync store of `@localess/svelte` kept listening** after the component that used them was
  gone.
- **`@localess/react/rsc`: a sync script that failed to load was an unhandled promise rejection.** It is now logged.

## [4.0.2] - 2026-09-30

### Security

- **Rich text: custom `link` renderers received the raw, unsanitized `href`.** Every renderer (`@localess/richtext`'s `renderRichTextToHtml`
  and the React and Vue walkers) spread the stored mark into the override's props, bypassing the `sanitizeUrl` allowlist that the built-in
  `<a>` applies — so the documented `link: ({ attrs }) => <Link href={attrs.href}>` pattern emitted `javascript:` hrefs from content stored
  as Tiptap JSON. Overrides now receive the mark with `attrs.href` already sanitized, via the new `sanitizeElement` helper in
  `@localess/richtext`. `sanitizeUrl` is now re-exported from `@localess/react` (and `/ssr`, `/rsc`); `escapeHtml`, `escapeAttr` and
  `sanitizeUrl` from `@localess/vue`, `@localess/svelte`, `@localess/astro` and `@localess/angular`, for custom string renderers, which must
  still escape what they interpolate.

### Changed

- **`@localess/cli`: `translation push` shows what Localess will change, not a local guess.** Before asking for confirmation,
  `update-existing` and `delete-missing` now ask the server for the keys, list them and say how many; with none to change they stop there.
  `--all`, which printed unchanged keys in the old preview, is removed.

## [4.0.1] - 2026-09-29

> **First complete v4 release.** `4.0.0` was published on 2026-09-05/06 for four packages only — `@localess/model`, `@localess/schema`,
> `@localess/live-preview` and `@localess/nuxt` — by an out-of-band run that did not reflect the finished v4 work, while the remaining eight
> packages stayed on `3.4.x`. Those four `4.0.0` versions are deprecated on npm. The entries below are relative to `4.0.0` and **do include
> breaking changes** despite the patch-level version, because `4.0.0` was never a complete release. Install `4.0.1` or later.

### Breaking

- **`AssetTransformParams` no longer accepts `download` or `f: 'original'`.**

  `download` became its own route: replace `assetLink(asset, { download: true })` with `assetDownloadLink(asset)`. React:
  `resolveAssetDownload`. Angular: `LocalessAssetService.downloadLink()`. Astro: `resolveAssetDownload`. It takes **no** transform
  parameters — the response never enters the image pipeline, and passing one is rejected with a `400`.

  `f: 'original'` also became a route: replace `assetLink(asset, { f: 'original' })` with `assetOriginalLink(asset)`. React:
  `resolveAssetOriginal`. Angular: `LocalessAssetService.originalLink()`. Astro: `resolveAssetOriginal`.

  To resize without converting, name the source format explicitly: `{ w: 400, f: 'jpeg' }` replaces `{ w: 400, f: 'original' }`.

- **`assetLink(asset)` no longer returns the uploaded file.** A still raster is re-encoded at its format's default quality even with no
  transform parameters — JPEG and WebP at 80, AVIF at 50, PNG lossless. A q95 camera export measured 587 KB and came back 219 KB, a 63%
  saving with no format change. Quality is normalised by the platform; format still only changes when you pass `f`. GIF, SVG, video and
  animations are served as stored.

  If you were relying on a bare asset URL for the exact uploaded bytes — archival, print, downstream processing — switch to
  `assetOriginalLink`.

  TypeScript consumers get a compile error naming the replacement. JavaScript consumers keep compiling and get a `400` from the API instead,
  whose message says what to do.

  **Requires a Localess deployment with v4 asset routes.** Against an older self-hosted Localess `assetDownloadLink` returns `404`, because
  that route does not exist yet. Upgrade the platform and the SDK together.

### Security

- **`@localess/richtext`: `sanitizeUrl` could be bypassed with obfuscated schemes (stored XSS).** `java\tscript:…`, `java&#x09;script:…`
  (after HTML-parser entity decoding) and hrefs with leading control characters were treated as scheme-less and passed through, while
  browsers strip those characters and run them as `javascript:`. The href is now normalized like the WHATWG URL parser (leading/trailing C0
  control or space stripped, tab/newline removed) before the allowlist check, and the normalized URL is returned. Affects every rich text
  HTML sink (Vue `v-html`, Svelte `{@html}`, Astro `set:html`, Angular `llRichText` / `<ll-rich-text>`, React 17/18) and both parsers.
- **`@localess/react/rsc`: the live-edit Server Action accepted calls from anyone.** Any client could POST to `localessLiveEditAction` to
  overwrite what the next visitor saw for a document and trigger `revalidatePath`, and grow the in-process cache with arbitrary ids. The
  action now rejects calls unless the server-side `localessInit()` set `enableSync: true`, the `id` was rendered by `/rsc`'s
  `LocalessDocument` with sync enabled, `type` is a known event, `path` is a same-site absolute path, and `data` is an object.
  `LocalessDocument` no longer reads the live-edit cache when sync is off.

### Changed — asset delivery behaviour (action may be required)

> These are **platform-side** changes to the `/api/v1/spaces/:spaceId/assets/:assetId` endpoint. No SDK signature changes, but the bytes and
> `Content-Type` your asset URLs return do change once the platform ships them. Listed here because `assetUrl()` callers see the difference
> without touching their code.

- **No format is converted implicitly.** `f` is the only thing that changes an image's format — a URL built without it returns the format
  that was uploaded. (It is still re-encoded at that format's default quality; see the next entry.)

  **Passing `f` is how you cut transfer size**, opt-in rather than imposed because a format change is the developer's call. How much it
  saves is **content-dependent**: measured against mozjpeg JPEG at the same default quality, a smooth photographic source gave `f: 'webp'`
  −20% and `f: 'avif'` −63%, while a grainy one gave `f: 'webp'` **+84%** and `f: 'avif'` −37%.

  So `f: 'avif'` is consistently smaller, at roughly 2.5× the encode time, while **`f: 'webp'` can be larger than the JPEG it replaces** on
  noisy or textured content. Do not assume the usual "WebP is 25–35% smaller" figure holds for your assets.

  A resize without `f` re-encodes in the _source_ format — `{ w: 400 }` on a JPEG returns a 400 px JPEG. The size changes, the format does
  not.

- **`q` is no longer defaulted to 80.** Omit it and each encoder applies its own calibrated default: JPEG and WebP 80, AVIF 50, PNG
  lossless. An explicit `q` always wins.

  A quality number is not portable between codecs — AVIF is quantizer-based and sits on a different perceptual curve, so 50 there is roughly
  what 80 is for JPEG. Forcing 80 onto every encoder made `f: 'avif'` produce files several times larger than its own default, and larger
  than the equivalent WebP. **If you pass `q` explicitly alongside `f: 'avif'`, re-check the value** — 80 there is a much higher quality
  setting than 80 for JPEG.

- **`w` and `h` above the source size now redirect instead of being silently clamped**, and are bounded to 1–8192. `?w=5000` on a 400 px
  asset responds `302` to `?w=400`; a value outside 1–8192 is rejected with `400`.

  The principle is _one URL, one output_. Clamping meant `w=5000` and `w=99999` returned identical bytes under two cache keys, so the CDN
  stored both and Sharp ran twice for the same result. Redirecting collapses every oversized spelling onto one canonical URL instead — the
  same approach the `cv` parameter already uses for content.

  **Responsive images are unaffected.** Browsers follow redirects inside `srcset`, so a ladder that walks past a small source still works;
  its upper entries simply converge on the same canonical URL. Nothing upscales.

  With **both** dimensions oversized the box shrinks proportionally rather than per-axis, so `fit` keeps its meaning:
  `?w=5000&h=5000&fit=cover` against 400×300 becomes `?w=300&h=300&fit=cover`, a square box that still crops — not `400×300`, which would
  not.

  Assets with no recorded dimensions are served as requested, since the source size is unknown.

- **Default quality is now 80** (was 85), for requests that do not pass `q`.

- **`download: true` returns the stored original.** Previously it only changed `Content-Disposition`; it now also opts out of the WebP
  default, so a download hands back the file that was uploaded, with its original extension. An explicit `f` still wins, and `w`/`h` still
  apply.

- **Transformed responses carry an `ETag`**, and a matching `If-None-Match` returns `304` before any re-encode.

- **⚠ Malformed `w`, `h` and `q` are now rejected with `400` instead of being silently ignored** — and that `400` is cached for an hour.
  This is the one change here that can break a URL which works today.

  Previously `?w=abc` served the untransformed image; it now fails the request. The case to check for is a template emitting a placeholder —
  `?w=undefined`, `?w=null`, `?w=NaN` — which used to degrade gracefully and no longer does. Omit the parameter instead.

  | Value                           | Before                | Now                  |
  | ------------------------------- | --------------------- | -------------------- |
  | `w=abc`, `w=undefined`, `w=NaN` | ignored, image served | **`400`**            |
  | `w=0`, `w=-5`                   | ignored, image served | **`400`**            |
  | `q=abc`                         | defaulted             | **`400`**            |
  | `q=150`, `q=101`, `q=0`         | clamped to 100 / 1    | **`400`**            |
  | `w=400.9`, `q=50.5`             | truncated to 400 / 50 | **`400`**            |
  | `w=0400`, `w=4e2`               | parsed as 400         | **`400`**            |
  | `w=` (empty)                    | ignored               | ignored — unchanged  |
  | `w=400`, `q=50`                 | accepted              | accepted — unchanged |

  **Fractions and aliases are rejected as a caching rule, not a pedantic one.** `q=50`, `q=50.1` and `q=50.5` all encode at quality 50 and
  return byte-identical responses — but they are three URLs, so three CDN cache entries and three runs of the image pipeline for the same
  bytes. `w=400`, `w=0400` and `w=4e2` do the same for resizing. The usual source of a fraction is a CSS width times a fractional device
  pixel ratio, so **round computed dimensions** before passing them.

  `f` and `fit` already behaved this way; the numeric parameters now match them.

- **`Content-Disposition` for `download: true` is now `attachment`**, not `form-data`. RFC 6266 defines `inline` and `attachment`;
  `form-data` is a multipart-body token that only worked because browsers fall back to `attachment` for unrecognised types. No practical
  change for browsers.

- **Non-ASCII asset names now download under their real name.** The header carries an RFC 5987 `filename*` parameter with an ASCII-safe
  `filename` fallback, so an asset named in Cyrillic or CJK no longer saves as a string of percent-escapes.

- **A `404` for an asset that does not exist is cached; one for an upload still in flight is not.** A deleted asset still referenced by
  published content no longer re-enters the function on every page view, while an asset whose upload has not finished is not pinned behind a
  cached `404`.

### Added

- **`@localess/model`** — requesting a _lossless_ format the source already is (`f: 'png'` on a PNG) is served as a passthrough, since the
  re-encode would produce equivalent bytes. Lossy formats deliberately still re-encode: `f: 'jpeg'` on a JPEG compresses at `q`, which keeps
  the WebP escape hatch cheap.

- **`@localess/client`** — `buildAssetQueryString` now **throws a `TypeError`** for a `w`, `h` or `q` that the API would reject: a
  non-finite number, or a non-positive `w`/`h`. This surfaces the bug at the call site rather than as a `400` cached for an hour in
  production.

  It matters because `NaN` **is** a `number` to TypeScript, so `{ w: NaN }` — from a failed `parseInt`, a division, an absent CMS field —
  type-checks cleanly and used to build a working URL back when the API ignored malformed numerics. `null` slipping through from plain JS
  behaves the same way.

  `w`, `h` and `q` must now be **whole numbers**, and `q` must be within its documented **1–100** range — both matching the API exactly. A
  fraction is rejected rather than truncated: `{ q: 50.5 }` encodes identically to `{ q: 50 }` but produces a different URL, and therefore a
  duplicate CDN cache entry. Omitting a parameter is still always valid — `{ w: undefined }` is treated as absent, not invalid.

  This is deliberately a throw rather than silently dropping the parameter, which would re-introduce at the SDK layer exactly the leniency
  the API removed.

- **`@localess/angular`** — `NgOptimizedImage` now reaches every transform parameter. The `IMAGE_LOADER` registered by `provideLocaless`
  honours `[loaderParams]`, so `h`, `q`, `f`, `fit` and `thumbnail` work through `ngSrc` — previously only `w` did, leaving `ngSrc` strictly
  less capable than the `llAsset` pipe and `LocalessAssetService.link()` in the same package.

  ```html
  <img ngSrc="..." width="800" height="600" [loaderParams]="{ f: 'avif', fit: 'inside' }" />
  ```

  Angular's per-entry width still wins over a `w` in `loaderParams`, so `srcset` generation is unaffected. The `height` Angular derives from
  the declared aspect ratio is deliberately **not** forwarded: sending both `w` and `h` switches the API from width-only scaling to a `fit`
  crop, which would silently crop whenever the declared ratio differs from the source's. Pass `h` through `loaderParams` to opt into a box.

- **`@localess/client`** — a resilience layer on every request, on by default:
  - **Retries** network failures and `408`/`429`/`500`/`502`/`503`/`504` (3 attempts by default), with exponential backoff and **full
    jitter**. `401`/`403`/`404` throw immediately — a bad token will not fix itself. All four fetching methods are `GET`s, so retrying is
    idempotent.
  - **`Retry-After`** is honoured in preference to the computed backoff, clamped to `maxDelayMs`.
  - **Timeouts** via `timeoutMs` (default 15s, per attempt). Previously `fetch` had no timeout in Node, so a hung connection could stall a
    static build indefinitely.
  - **Cancellation** via `signal` on every fetching method, composed with the client's timeout. A caller abort is never retried; a timeout
    is.
  - **An injectable `fetch`**, for instrumentation, a runtime-specific implementation, or tests.
  - `LocalessApiError` and `LocalessNetworkError` now carry `attempts`, and the rendered error box shows an `Attempts` row when a request
    was retried.

  All options are optional and additive. Set `retry: false` and `timeoutMs: false` for the previous behaviour.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Fixed

- **`@localess/react`** — `resolveAssetOriginal` and `resolveAssetDownload` are now exported from `@localess/react/ssr` and
  `@localess/react/rsc`, not only from the default export. `src/ssr/index.ts` re-exports from `../core/client` with an explicit named list
  that predated both functions, and `/rsc` re-exports `/ssr`, so the gap covered both.

  This mattered because the `download` transform parameter was removed in the same release: an SSR or App Router app had the old API gone
  and the replacement unreachable, leaving no way at all to build a download or original-bytes link from the entry point Next.js uses.

- **`@localess/angular`** — the `src` attribute of an `ngSrc` image no longer points at the untransformed original. Angular builds that
  attribute by calling the loader with **no width** (see `getRewrittenSrc`), for every image rather than only `fill` ones, and the old
  loader fell through to the bare URL whenever width was absent. It now emits whatever `loaderParams` provide.

  This mattered most where `NgOptimizedImage` generates no `srcset` at all — with no `sizes` and a declared `width > 1920` or
  `height > 1080`, Angular skips srcset as "oversized", leaving `src` as the only URL. A large hero therefore fetched the full-resolution
  original. Setting `[loaderParams]="{ w: 1920 }"` now bounds it.

### Changed

- **`@localess/client`** — cache keys no longer contain the API token. Previously the key was the full request URL, so two clients on one
  space could not share an entry and any cache that logged or persisted keys persisted a credential — which matters more now that keys can
  leave the process. Draft-ness stays in the key via `version`, and failures are still never cached.

  **Consequence:** a cache instance shared between two clients is shared across their tokens. Safe for equal permissions; **do not share one
  between tokens with different permissions**. See [ADR 003](docs/decisions/003-ttl-cache-design.md).

- **BREAKING** — the API no longer returns raw `assets`/`links`/`references` **id arrays** on documents inside a `references` map. Those
  arrays are a denormalized index of edges that already exist in `data` — a `REFERENCE` field value is `{ kind: 'REFERENCE', uri }` — so
  they were redundant on the wire, and the top-level document already stripped them. Resolved references are now consistent with it.

  No type change: `References` stays `Record<string, Content>`, since it is a shared shape reused in more than one place. The three
  collection fields are optional, so they are simply always `undefined` on a resolved reference. The behaviour is documented on
  `ContentFetchParams.resolveReference`, which is the endpoint that produces the map.

  To follow a reference, read the `uri` off the field value and look it up in the same map:

  ```ts
  const authorId = content.data?.author?.uri;
  const author = authorId ? content.references?.[authorId] : undefined;
  ```

  This also fixes a silent bug: `References` previously typed its values as `Content`, whose `references`/`links`/`assets` are maps, while
  the runtime values were arrays. So `Object.keys(ref.references)` compiled and returned array indices (`"0"`, `"1"`, …) instead of content
  ids. That code now fails to compile.

- **BREAKING (types only)** — **`@localess/model`**: `Content` now declares `locale: string`. The API has always returned it on both content
  endpoints, but the type never described it, so `content.locale` did not type-check even though the value was present. Reading it no longer
  needs a cast.

  This is a compile-time break for code that _constructs_ a `Content` — most likely test fixtures, which now need a `locale`. No runtime
  behaviour changes, and no response shape changes.

  `ContentMetadata` deliberately does **not** gain `locale`: it types `Links` and `getLinks()` results, which genuinely carry none.

  Note the value is the locale the API **actually served**, which may differ from the one requested — when a locale does not exist in the
  space, the API falls back to the space's `localeFallback`. Code that assumed the requested locale came back can now verify it.

### Fixed

- **`@localess/client`**: corrected the JSDoc for `resolveReference`, `resolveLink` and `resolveAsset`. They previously read as though
  resolution walked the whole graph; they now state that resolution is **one level deep**, all-or-nothing, and that a target which cannot be
  resolved is **silently omitted** from the map while the request still succeeds. The same correction was applied to `docs/client.md`,
  `packages/client/SKILL.md` and `packages/angular/SKILL.md`.
- **`@localess/client`**: `assetLink()` and `buildAssetQueryString()` keep emitting `download` and `thumbnail` as valueless flags — the form
  the Localess API treats as presence and the form the Localess UI itself links to. A `thumbnail` request was previously a silent no-op
  because the API tested it for truthiness; that has been fixed on the API side, so `thumbnail: true` now works against an updated Localess
  deployment with no SDK change required.

## [4.0.0] - 2026-09-04

> Major release: the SDK grows from four packages to ten, and shared types move into a dedicated `@localess/model` root package. Package
> boundaries are documented in [ADR 005](docs/decisions/005-package-boundary-discipline.md),
> [ADR 007](docs/decisions/007-shared-richtext-package.md), [ADR 008](docs/decisions/008-schema-package.md), and
> [ADR 009](docs/decisions/009-shared-model-package.md).

### Added

- **`@localess/model`** — new zero-dependency root package holding the shared domain-model types (`Content`, `ContentAsset`, `ContentLink`,
  `ContentReference`, `ContentRichText`, `Locale`, `Space`, `Translations`, and the schema shapes `SchemaExport`, `SchemaField`,
  `SchemaFieldKind`, …). `@localess/client`, `@localess/richtext`, and `@localess/schema` depend on it and re-export what they need.
- **`@localess/richtext`** — new framework-neutral rich text model and HTML renderer for Localess's TipTap JSON, with node/mark renderer
  overrides and shared fixtures. All framework packages render rich text through it.
- **`@localess/schema`** — new schema-as-code package: `defineEnum`, `defineSchema`, `defineConfig`, `toSchemaExport`, non-throwing
  `validate()`, and pure TypeScript content-type inference (`InferContent`, `InferContentData`, `InferEnum`). `OPTIONS` fields infer arrays
  of enum values and `SCHEMAS` fields accept by-value component references, both with matching validation rules. `defineField` is an
  optional per-field wrapper that catches a stray property from the wrong field kind at the call site.
- **`@localess/vue`** — new Vue 3 integration: `Localess` plugin, `LocalessComponent`, `LocalessDocument`, `LocalessRichText`,
  `useLocaless`/`useLocalessSync`/`useLocalessRichText` composables, `localessEditable`/`localessEditableField` helpers, a
  `@localess/vue/vite` plugin for component auto-registration, and a Nuxt playground.
- **`@localess/svelte`** — new Svelte 5 integration: `localessInit`/`getLocaless` context, `LocalessComponent`, `LocalessDocument`,
  `LocalessRichText`, `localessEditable` action, sync stores, and a SvelteKit playground. Built with `svelte-package` (ESM-only).
- **`@localess/astro`** — new Astro integration (Astro 6 and 7): `localess()` integration entry, native `.astro` components, component
  auto-registration from a `componentsDir`, `getLocalessClient`/`resolveAsset`/`getLivePayload` helpers, and Visual Editor live preview via
  reload. See [ADR 006](docs/decisions/006-astro-integration-architecture.md).
- `@localess/react`: `@localess/react/vite` and `@localess/react/vite/virtual-modules` entry points — a Vite plugin that automates Localess
  SSR integrations; `LocalessRichText` component; `AnyLocalessComponent` type; React Router and TanStack Start playgrounds (dynamic and
  static variants).
- `@localess/angular`: `[llComponent]` directive for non-wrapping dynamic component rendering, `LocalessDocument`, `LocalessRichText`
  component and rich text pipe, `SchemaComponent` base class (with `AnySchemaComponent`) for registered components, and `TransferState`
  hydration in `LocalessContentService` so the secret token never reaches browser network requests.
- `@localess/cli`: `schema pull|push|diff|validate` commands for syncing `@localess/schema` definitions with a Localess space;
  `translation diff` command; grouped diff output by status with an option to include unchanged entries (translations and schemas); pre-push
  previews that include unchanged keys; the pre-push diff is reconciled against the server's result and mismatches are reported as warnings.
- `playgrounds/schema` — minimal schema-as-code playground exercising `@localess/schema` and the CLI `schema` commands.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- **Breaking — `@localess/angular`:** single unified entry point. The `@localess/angular/browser` and `@localess/angular/server` entry
  points and their duplicated services are removed; configure everything through `provideLocaless({ origin, spaceId, token, ... })`, where
  the token type (public vs secret) follows the app's rendering mode. `LocalessContentService` methods now return Promises. The
  `LocalessComponent` wrapper component is replaced by the `[llComponent]` directive.
- **Breaking — `@localess/react`:** component-registration helper functions are replaced by a single `localessInit({ components, ... })`;
  `LocalessComponentProps` is renamed `LocalessSchemaProps`; the standalone `LocalessSync` helper is replaced by a live-edit cache with
  explicit output modes (`/rsc`, `/ssr`); the `enableSync` flag is removed from the locales configuration.
- **Breaking — `@localess/cli`:** command groups are now singular — `translation pull|push|diff` and `type generate` — with `translations`
  and `types` kept as aliases.
- **Breaking — shared types:** domain-model types formerly declared in `@localess/client` now live in `@localess/model` and are re-exported
  by `@localess/client` and every framework package's models barrel.
- `@localess/react`, `@localess/vue`, `@localess/svelte`: SSR documentation and playgrounds import `localessClient` from the framework
  package (`@localess/react/ssr`, `@localess/vue`, `@localess/svelte`) instead of `@localess/client` directly.
- `@localess/vue`: the `vLocalessEditable` directive is replaced by the `localessEditable` function.
- Every framework package routes its `@localess/client` imports through exactly three files (a models module, a utils module, and one client
  file) and its `@localess/richtext` imports through a designated richtext file — see each package's `CONTRIBUTING.md`. `@localess/astro` is
  not yet converted.
- Vite configs migrated to `.mts` and `import.meta.dirname`; `LocalessApiError` re-exported consistently across packages.
- Project documentation restructured under `docs/` (per-package references plus ADRs 005–009); `AGENTS.md` is now a redirect stub.

### Removed

- `@localess/react`: the Vite plugin for component auto-registration (the `/vite` entry point now serves SSR integration only).
- `@localess/angular`: `/browser` and `/server` entry points (see Changed).
- Unused OpenAPI specifications and a committed credentials file removed from playgrounds.

## [3.4.0] - 2026-08-09

> **Versioning note:** mid-development this range was briefly bumped to `3.4.1` (`b3bf314`) and then correctly rolled back to `3.4.0`
> (`1c5968b`) after more work landed on top of it — that rollback was intentional, not a mistake. `3.4.0` and `3.4.1` had only gone out as
> `-dev.*` snapshot prereleases before this; `3.3.0` was npm's `latest` until this release.

### Added

- `unpublish` and `leaveSchema` Visual Editor sync events.
- Comprehensive test coverage across all packages, wired into CI.
- `@localess/react`: `/ssr` export now provides its own `LocalessServerComponent` / `LocalessServerDocument` — a sync-free renderer and
  document wrapper split out of the `rsc`/`ssr` entry points (currently uncommitted working-tree changes).
- `@localess/client`: `LocalessApiError` for structured API error handling, with richer error messages/hints for 403 responses, network
  errors, and expired-token cases (with a link to token settings).
- `resolveAsset` and content-fetching methods gained an optional transform-parameters argument for building transformed asset URLs (client,
  react, angular).
- `@localess/cli`: `--verbose` option on commands for debug output.
- `@localess/angular`: unit tests for `ServerAssetService`, `ServerContentService`, and `ServerTranslationService`.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Refactored Visual Editor sync into a dedicated `LocalessSyncService` with simplified event subscription.
- `@localess/react` `SKILL.md` and `docs/react.md` updated to document the `/rsc` and `/ssr` export split and the `useLocaless` re-export.
- `@localess/angular`: dependencies bumped to v21.x; `@angular/platform-browser` added as a peer and regular dependency; `LocalessDocument`
  now accepts the full content object instead of separate props; tests migrated to Vitest with updated file naming conventions.
- Removed the unused `force` parameter from `loadLocalessSync`.
- Removed the `fileSystemCache` option.
- Documentation updated to reflect the Node.js `>= 24.0.0` requirement.

### Fixed

- CI test scripts now run once instead of in watch mode; `@localess/react` tests switched to `happy-dom`.
- Removed invalid `Buffer` casts and simplified mocks in `@localess/cli` session tests that were breaking the build.

## [3.3.0] - 2026-07-08

### Added

- `draft` flag support for pulling unpublished translations via the CLI.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Updated the TTL cache implementation; schema components now support assets.
- Updated Visual Editor sync handling in Localess components.

## [3.2.4] - 2026-06-11

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Replaced the `version` option on `translationsPullCommand` with a `draft` flag for clarity.
- Bumped the Node.js engine requirement to `>= 24.0.0`; updated `@types/node` and `vite` accordingly.

## [3.2.3] - 2026-06-11

### Added

- `version` option on `translationsPullCommand` / `getTranslations` to fetch draft vs. published content.

## [3.2.2] - 2026-06-09

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Refactored `loadLocalessSync`, streamlining its rejection conditions.

## [3.2.1] - 2026-06-09

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Refactored public API / index exports to use `export type` for clarity.

## [3.2.0] - 2026-05-31

### Added

- Optional transform parameters for asset URLs in `@localess/angular`.

## [3.1.0] - 2026-05-29

### Added

- `@localess/angular` package, with SSR support out of the box.
- Asset metadata and an `assets` interface on content and component props.

## [3.0.10] - 2026-05-20

### Added

- `publishConfig` (public access) to all packages.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- CI cleanup: removed redundant publish/build workflow steps.

## [3.0.9] - 2026-05-20

### Added

- `AssetTransformParams` type; `assetLink` / `resolveAsset` now support image transformations.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- CI migrated to `actions/checkout@v6` / `actions/setup-node@v6`; added dev-branch snapshot publish workflow.

## [3.0.8] - 2026-05-14

### Added

- CLI version check with dynamic version reporting.
- Version-bumping script and related npm scripts for lockstep releases.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Refactored the cache implementation, removing `FileSystemCache`.
- Refined the `version` type in client options.

## [3.0.7] - 2026-05-12

### Added

- File-system caching option (`cacheTTL`).
- `delete-missing` update strategy for translations.

## [3.0.6] - 2026-05-02

### Added

- `ensureGitignore` helper to automatically manage `.gitignore` entries.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Bumped `vite-plugin-dts` to 5.0.0 and removed the `orval` dependency.
- Bumped `@tiptap` dependencies to 3.22.5 and removed unused packages.

## [3.0.5] - 2026-04-28

### Added

- Sorting and flattening utilities for translation objects.

## [3.0.4] - 2026-04-27

### Added

- Tests for type generation.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Improved field sorting in the type generator.

## [3.0.3] - 2026-04-27

### Added

- `prefix` option for type generation, for customizable generated type names.

## [3.0.2] - 2026-04-26

### Added

- React hooks and utility functions.
- Server-side `LocalessDocument` component for React.
- `localess types generate` — schema-to-TypeScript-interface generation, including `_id` and `_schema` fields.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Normalized `origin` URLs (strip trailing slash).
- `loadLocalessSync` now returns a Promise, with improved error handling.
- `LocalessSync` accepts `origin` and `enableSync` props.

## [3.0.1] - 2026-03-23

### Added

- `SKILL.md` files documenting each package's API for AI coding agents.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Unified the npm publish process across packages.

## [3.0.0] - 2026-03-13

### Added

- `@localess/cli` package: `login` / `logout` commands, `localess types generate`, `localess translations pull` (with draft-version fetch)
  and `localess translations push` (with `--dry-run`), and automatic retry on failed API requests.

- **`@localess/client`** — caching is now pluggable and framework-aware:
  - `cache?: ICache<unknown>` replaces the built-in cache. `ICache` methods may now return promises, so a Redis- or KV-backed cache is
    expressible without wrapping. **No adapter ships with the SDK** — the interface is the deliverable, so the zero-dependency constraint
    holds.
  - `fetchInit?: { next?, cache? }` on the client and per call, merged into every `fetch`. This makes Next.js on-demand revalidation
    possible for the first time: `revalidateTag('localess:slug:home')` now works.
  - **Cache tags are generated** when `next` is set without explicit `tags` — `localess`, `localess:space:<id>`, and one of `localess:links`
    / `localess:content:<id>` / `localess:slug:<slug>` / `localess:translations:<locale>`. `localessCacheTags()` is exported so a webhook
    handler can produce the same strings.
  - **A request carrying `fetchInit` bypasses the client's own cache** — neither read nor written. Two caching layers over one call is how
    content survives a `revalidateTag()`.

### Changed

- Documentation and build tooling overhaul across all packages.

## [1.0.0] - 2026-01-29

Initial release of `@localess/client` and `@localess/react`.
