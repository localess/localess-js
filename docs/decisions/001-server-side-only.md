# ADR 001: @localess/client Is Server-Side Only (Secret Tokens), With a Public-Token Exception

_The names here are older than Localess 5.0.0, whose tokens are Public (`pub_…`), Preview (`prv_…`) and Management (`mgt_…`): read “secret
token” as a Preview or Management token, and “public token” as a Public one._

## Context

`@localess/client` authenticates every API request with an API token (`token` option). Historically, every token granted read/write access
to a Localess space — a **secret token** — so applications needed to keep it out of browser bundles entirely.

Localess now also issues **public tokens**: read-only, scoped to published content and translations only (no draft/preview access, no write
access). A public token is safe to embed in client-side code — the same trust model as Storyblok's public CDN access token, and the reason
`docs/decisions/006-astro-integration-architecture.md` previously contrasted the two (`@localess/client`'s token is a secret, unlike
Storyblok's public CDN access token) no longer fully holds for the public-token case.

Additionally, the SDK requires Node.js >= 24. It uses the native `fetch` API and does not polyfill browser environment differences — this
remains true regardless of token type, and is a separate reason `@localess/client` itself is not meant to run in a browser at all (see
below).

## Decision

`@localess/client` itself remains a server-side-only library, regardless of token type — it must never be imported in React Client
Components, browser entry points, or any code that ships to the client bundle. This is unchanged: it targets Node.js's `fetch`, not browser
`fetch`, and nothing about the public-token exception below changes that.

**What changes:** a **secret token** must never be exposed client-side, full stop. A **public token** (read-only, published content and
translations only) is safe to use client-side — but only through a framework package's client-side primitives, never by importing
`@localess/client` directly in the browser.

**Currently, this exception is implemented in `@localess/react`, `@localess/angular`, `@localess/vue`, and `@localess/svelte`.** A
client-rendered React app (a Vite SPA) calls `localessInit()` in the browser with a public token and fetches with `useLocalessContent` or
`useLocaless`. React's client-side `LocalessDocument` fallback from the root entry point (used under Next.js `output: 'export'`, where no
Server Action can run) calls `localessInit()` a second time from a Client Component boundary, using a public token, to populate the
client-side component registry and enable Visual Editor sync there. `@localess/angular`'s `provideLocaless({ token, ... })` takes a single
token whose type (secret vs. public) is determined by the app's rendering mode: a secret token when content is fetched server-side and
hydrated to the browser via `LocalessContentService`'s `TransferState` integration, a public token when the app fetches content directly in
the browser (pure client-side-rendered apps, no SSR). `@localess/vue` (`app.use(Localess, { token, ... })`) and `@localess/svelte`
(`localessInit({ token, ... })`) are rendering-only packages whose client is used in the browser in CSR apps, so their CSR quick starts take
a public token; in SSR (Nuxt, SvelteKit) the secret token stays in server-only code and each package's re-exported `localessClient` is used
there. `@localess/cli` and `@localess/astro` have not been reworked to take public tokens into account yet — until they are, treat their
token as secret-only, and do not suggest client-side `localessInit`-equivalent calls for them.

**Known, deliberate, temporary violation — `@localess/react/vite`'s `localess()` plugin.** `vite-plugin-localess-init.ts` currently ships
the single `token` it's given to _both_ the SSR graph and the client bundle, unconditionally — there is no secret/public split for this
plugin (a prior `publicToken` option/no-op-without-it design was removed). This was a conscious maintainer decision to unblock Vite
SSR-framework playgrounds (TanStack Start, React Router v7) rather than an oversight; it is tracked as debt, not precedent. Do not extend
this pattern to `@localess/angular`, `@localess/cli`, or `@localess/astro`, and do not treat it as license to relax the "never suggest
passing a secret token client-side" rule elsewhere — it applies narrowly to this one plugin until a real public/scoped-token mechanism
replaces it.

For React apps otherwise, always fetch Localess data in Server Components, `getServerSideProps`, API routes, or other server-side contexts
(using the secret token), then pass the result as props to client components. The public-token exception is specifically for the
registry/sync bootstrapping problem, not a general invitation to fetch content client-side with a secret token.

**Exception — the browser-safe utility surface.** A small set of exports carry no token and are safe (and meant) to run in the browser:
`isBrowser`, `isIframe`, `loadLocalessSync`, `localessEditable`, `localessEditableField`, and the sync event types (`LocalessSync`,
`EventToApp`, `EventCallback`, `EventToAppType`). These exist in `@localess/client` because they're the framework-agnostic primitives every
SDK (`@localess/react`, `@localess/angular`, `@localess/astro`) needs identically — duplicating them per-framework would be the real
inconsistency. Framework packages re-export them as-is rather than reimplementing them.

_Update ([ADR 013](013-live-preview-package.md), 2026-09-06):_ this browser-safe surface has moved to `@localess/live-preview` —
`packages/client/src/` no longer contains `sync.ts`/`editable.ts`, and `@localess/client` only keeps `@deprecated` re-exports of these
symbols. _Update ([ADR 011](011-nuxt-module-depends-on-vue.md)):_ `@localess/nuxt` also implements the public-token exception, via separate
`token` (public) and `serverToken` (secret) options.

## Consequences

**For contributors:**

- Never suggest `@localess/client` usage in client-side code, even in examples — the public-token exception is implemented via
  `@localess/react`'s own `localessInit`, not by importing `@localess/client` directly in the browser.
- Never suggest passing a secret token client-side, in any package, for any reason.
- Do not use `window`, `document`, `localStorage`, or other browser globals anywhere in `packages/client/`, **except** inside the
  browser-safe utility surface named above (`sync.ts`, `editable.ts`, `utils/`) — those files exist specifically to be called from the
  browser.
- `@localess/react` exports `useLocaless` hook and `LocalessDocument` component for client-side usage — these are the correct client-side
  primitives; they do not expose a secret token. The root entry point's client-side `LocalessDocument` fallback additionally accepts a
  public token via a second `localessInit()` call, specifically for `output: 'export'`.
- Before suggesting a public-token pattern for `@localess/cli` or `@localess/astro`, confirm that package has actually been reworked for it
  — don't assume parity with `@localess/react`/`@localess/angular` just because this ADR now describes the concept generally.

**For API design:**

- New methods added to `LocalessClient` interface may use Node.js built-ins freely.
- `@localess/client`'s `token` option is untyped as to secret-vs-public — that distinction lives entirely in which token the caller was
  issued and where they choose to use it, not in the SDK. `@localess/client` does not attempt to detect or enforce which kind of token it
  was given.
- A secret token is always included as a query parameter on the server — never persisted client-side. A public token, when used client-side
  per the exception above, is expected to appear in client-side network requests; that's what makes it public.

## Amendment (2026-12-21): the SDK enforces where each token type may go

Localess 5 tokens name their type in a prefix: `pub_` Public, `prv_` Preview (reads drafts), `mgt_` Management. Tokens from before 5.0.0
were not migrated and no longer work. The prefix makes the rule above checkable, so the SDK now enforces it instead of leaving it to the
caller, and the "does not attempt to detect or enforce" consequence above no longer holds.

**Rule.** A Public token works anywhere; a Preview token on a server only; a Management token only in `@localess/cli`; a value without one
of these prefixes nowhere. `version: 'draft'` needs a Preview token.

**Where it is enforced.**

- `localessClient()` throws an `Error` naming the fix when it is created, before any request. It judges where it runs by
  `typeof window === 'undefined'`, a check rather than a use of a browser global, so the consequence above about browser globals in
  `packages/client/` stands. Every framework package creates its clients through it.
- The pure helpers `localessTokenType()` and `localessTokenProblem()` are exported, so a package that knows a token will reach the browser
  fails its build before the token is in a bundle: `@localess/nuxt` for `token` (and, at run time, for `NUXT_PUBLIC_LOCALESS_TOKEN`), and
  `@localess/react/vite`'s `localess()` for its `token`. The latter ends the "known, deliberate, temporary violation" above: the plugin
  still ships its token to the browser, but only a Public token, which is meant for it.
- `@localess/astro` accepts `pub_` or `prv_`, on the server only, until it gets a browser client.

**Decisions.**

- **Only the prefix is checked**, not the checksum the platform also verifies: what a token may do is the API's to say, and the prefix is
  enough to keep a Preview or Management token out of the browser.
- **A rule break throws**, rather than warning, so a leak fails a build or a render instead of shipping.
- **A Preview token in the browser can be allowed, on purpose.** A browser-only app has no other way to show drafts, which an internal
  preview deployment behind a login or a VPN may need. `dangerouslyAllowPreviewTokenInBrowser: true` (on `localessClient()`, passed through
  by every framework package's setup, and on `@localess/nuxt`'s and `@localess/react/vite`'s options) turns that one error into a warning:
  logged once by the client, and printed in the build output where a build puts the token in a bundle (`localessTokenWarning()`). The error
  stays the default, and the option's name says what it does, so nobody gets it by accident and a reviewer sees it; the other cases
  (Management token, no prefix, drafts with a Public token) cannot work against the API, so nothing allows them. This follows the
  `dangerouslyAllowBrowser` option of the OpenAI and Anthropic SDKs.
- **A value without a prefix is refused**, since it cannot work against Localess 5 and would otherwise fail later, on the first request. SDK
  5 makes no attempt to work with a Localess 4 server, whose tokens have no prefix: 5.0.0 is not backwards compatible with 4.x.
- **Shipped as breaking in 5.0.0**, with the other changes of that major.

The e2e mock answers a token of the wrong shape with `401`, as the platform does, and the playground checks look for any Preview token in
what a browser loads. See [`docs/roadmap/token-type-guard.md`](../roadmap/token-type-guard.md).

## Amendment (2026-12-23): Public and Preview tokens are accepted everywhere, for now

The errors of the amendment above made setups harder to understand than the mistake they prevent, so they are gone until the setup itself is
simpler. This replaces its rule, its `dangerouslyAllowPreviewTokenInBrowser` option and its `localessTokenWarning()` helper; none of them
was in a release.

**Rule.** A Public and a Preview token are accepted on a server and in a browser. A configuration that cannot work still throws when the
client is created: a Management token, a value without a prefix, and `version: 'draft'` with a Public token, which the API answers with
`403`. `@localess/nuxt`, `@localess/astro`, `@localess/react/vite` and `@localess/angular` throw it when they are configured.

**What is given up.** Nothing stops a Preview token from reaching a browser bundle, where every visitor can read every draft of the space
with it. `localessClient()` logs a warning once in that browser, and the docs of every package say to use a Public token there. The
recommendation of this ADR is unchanged; only its enforcement is.

**Replaced the same day** by the last amendment below, which refuses a Preview token in the browser again:
[`docs/roadmap/token-type-guard.md`](../roadmap/token-type-guard.md).

## Amendment (2026-12-23): in every framework package, the setup and the client are two calls

One `localessInit()` registered the components and created the client. The browser needs the first in every app that hydrates and the second
only where it fetches, so every such app shipped a token nothing there used. This replaces what is said above about the framework packages
and React's Vite plugin.

**Rule.** `defineLocaless()`, the new name of `localessInit()`, the `localess()` of `@localess/react/vite` and of `@localess/astro`, and
Angular's `provideLocaless()` set up rendering: the space, the components, live editing. They take no token and no client, and return
nothing. `localessClient()`, in Angular `provideLocalessClient()`, fetches and always takes a token; the app creates it, in a server-only
file, or in the browser when the browser fetches.

**Consequences.**

- An app that fetches on the server has no token in what a browser loads, Public or Preview, so it can read drafts with a Preview token
  there. The Vite plugin's "known, deliberate, temporary violation" is over: the generated code names the options it writes, so a `token`
  passed by mistake does not reach the bundle.
- `getLocalessClient()`, `useLocaless` and `useLocalessContent` are removed: each took the client from the rendering setup. A browser-only
  app fetches with its router's loader or its data library (`packages/react/docs/browser-fetching.md`).
- `npm run test:playgrounds` fails for any token, of any type, in a file a browser loads or a server answers, except in the playgrounds
  whose browser is given one.
- In `@localess/svelte`, `getLocaless()` is removed too, with the Svelte context it read. Components build asset addresses with
  `resolveAsset()`, as in React, which needs no token.
- `@localess/vue` has the same calls: `defineLocaless()` replaces the `Localess` plugin, and `useLocaless()`, `useLocalessAssets()` and the
  injection keys are removed.
- `@localess/nuxt` calls `defineLocaless()` for the app. Its one `token`, called `serverToken` before, stays in the private runtime config,
  and the public token it had next to it is removed: an app that fetches in the browser creates its own `localessClient()` with a Public
  token.
- `@localess/astro`'s token was never in the browser, but `localess()` wrote it into the server bundle, so whoever had the build had the
  token, and changing it meant building again. `getLocalessClient()` is removed: the app creates its client with a token from
  `astro:env/server`, which is read when the server starts and which Astro refuses to bundle for a browser.
- `@localess/angular` keeps a Public token in the browser in most apps: a route resolver runs there on client-side navigation. What changes
  is that the token is in one provider, so an app that fetches on the server only calls `provideLocalessClient()` in `app.config.server.ts`
  alone and ships none, and that asset URLs and live edits work without it.

## Amendment (2026-12-23): only a browser-only app has a token in the browser

**Rule.** An app rendered on a server or by a build (SSR, SSG) has no token in the browser, Public or Preview, in any framework. Only a
browser-only app (SPA) has one, a Public token, because it fetches there.

Angular broke it: the last amendment left a Public token in the browser of most Angular apps, whose resolvers run there on client-side
navigation. `@localess/angular` now reads the next page's content from the next page's own HTML, which carries what the server fetched
(`docs/angular.md`). `provideLocalessClient()` goes in `app.config.server.ts`, and in `app.config.ts` only for an SPA.

**Checked by** `npm run test:playgrounds`, which fails for any token in a file or an answer a browser gets, but for a Public one in the
browser-only apps, and by the browser tests, where no other app reads Localess after a click.

## Amendment (2026-12-23): a Preview token in a browser throws again

The error of the 2026-12-21 amendment was taken out because one call set up rendering and created the client, so a token that was right on
the server failed in a browser that never fetched. The setup and the client are now two calls, and only a browser-only app creates a client
in the browser, so the error points at the line that is wrong. This replaces the rule of "accepted everywhere, for now".

**Rule.** `localessClient()` throws for a Preview token in a browser (`typeof window !== 'undefined'`), as for a token that cannot work.
`dangerouslyAllowPreviewTokenInBrowser: true` turns that one error into a warning, logged once, for a site that only editors can open.

**Decisions.**

- **An error in development too, not only in production.** A new space starts with one token, a Preview one, so it is the first a developer
  copies into a browser-only app: they should learn it on the first run. A library in a browser also cannot tell reliably whether it runs in
  development.
- **An opt-out**, because a browser-only preview behind a login has no other way to show a document that was never published. With a Public
  token the Visual Editor still sends the current draft of a published one.
- **One check, `localessTokenProblem()`**, which finds out where it runs. `@localess/angular`'s `provideLocalessClient()` calls it with its
  options, so it throws where the token is written; a build script passes `browser: true` for a token it bundles.
- **A test in jsdom or happy-dom has a `window`** and counts as a browser: it needs a Public token, or the option.
- **In 5.0.0**, as adding it later would be a breaking change.
