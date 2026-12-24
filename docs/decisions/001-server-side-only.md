# ADR 001: Where a Token, and `@localess/client`, May Be Used

_Rewritten on 2026-12-23 for Localess 5.0.0. The first version said that `@localess/client` never runs in a browser; [History](#history)
keeps what changed and why. The file keeps its name because other documents link to it._

## Context

Every request to the Localess API carries a token, and whoever runs the code can read that token: in a browser, every visitor. What a token
may do therefore decides where it may be.

| Token      | Prefix | Reads                                        | Where it may be                       |
| ---------- | ------ | -------------------------------------------- | ------------------------------------- |
| Public     | `pub_` | published content and translations           | a server, a build, a browser-only app |
| Preview    | `prv_` | drafts too                                   | a server or a build only              |
| Management | `mgt_` | what `@localess/cli` needs, and it can write | `@localess/cli` only: always a secret |

## Decision

**1. The kind of app decides, in every framework.**

| App                          | Who fetches | A token in the browser  |
| ---------------------------- | ----------- | ----------------------- |
| Rendered on a server (SSR)   | the server  | never, not a Public one |
| Prerendered by a build (SSG) | the build   | never, not a Public one |
| Browser-only (SPA)           | the browser | yes, a Public token     |

**2. Setting up rendering and fetching are two calls.** `defineLocaless()`, the `localess()` of the Vite plugins and of `@localess/astro`,
and Angular's `provideLocaless()` take the space, the components and live editing: no token. `localessClient()`, in Angular
`provideLocalessClient()`, fetches and always takes one. The app creates it in a file only the server loads, or in the browser when the app
is browser-only. `@localess/nuxt` takes one `token`, which stays in the private runtime config.

**3. `@localess/client` itself runs in a browser in one case:** a browser-only app whose framework has no Localess package (Solid, Lit, no
framework at all), with a Public token. With React, Vue, Svelte or Angular, the app imports `localessClient` from that framework's package,
which is the same function and adds rendering. Everywhere else the package is for servers and builds.

**4. `localessClient()` refuses a token that is wrong for where it runs**, with an error that names the fix, before any request:

- a Preview token in a browser (`typeof window !== 'undefined'`). `dangerouslyAllowPreviewTokenInBrowser: true` turns this one error into a
  warning, logged once, for a browser-only site that only editors can open;
- a Management token, a value without a prefix, and `version: 'draft'` with a Public token: none of them can work, so nothing allows them.

The check is `localessTokenProblem()`. `@localess/nuxt` and `provideLocalessClient()` call it when they are configured, and a build script
can call it with `browser: true` for a token it puts in a bundle.

## Why

- **`@localess/client` in the browser is not less safe than a framework package's client.** It is the same code: React, Vue, Svelte and
  Angular apps already run it there. The token decides what a visitor can read, and the check in 4 is in the client itself. Forbidding the
  import left an app without a Localess package no way to fetch, while the docs said a Public token is safe in the browser.
- **An error, in development too.** A new space starts with one token, a Preview one, so it is the first a developer copies into a
  browser-only app: they should learn it on the first run. A library in a browser cannot tell reliably whether it runs in development.
- **An opt-out**, because a browser-only preview behind a login has no other way to show a document that was never published. With a Public
  token the Visual Editor still sends the current draft of a published one. The name follows `dangerouslyAllowBrowser` of the OpenAI and
  Anthropic SDKs: nobody sets it by accident, and a reviewer sees it.
- **Only the prefix is checked**, not whether the token exists or what it may do: that is the API's to say.

## Consequences

- Never write an example that puts a Preview or Management token in browser code, or any token in the browser code of an app that is
  rendered on a server or prerendered.
- Docs and examples of a browser-only app use a Public token, and name `dangerouslyAllowPreviewTokenInBrowser` only to explain it.
- **The code of `@localess/client` must run on a server and in a browser.** No `node:` import, no Node.js global without a check
  (`typeof process !== 'undefined'`), and no `document` or `localStorage`: browser-only Visual Editor code is in `@localess/live-preview`
  ([ADR 013](013-live-preview-package.md)).
- A new place that creates a client, or ships a token to a browser, goes through `localessClient()` or `localessTokenProblem()`.
- A test that runs in jsdom or happy-dom has a `window`, so it counts as a browser: it needs a Public token, or the option.

**Checked by** the unit tests of the token check, by `npm run test:playgrounds`, which fails for any token in a file or an answer a browser
gets, but for a Public one in the browser-only apps, and by `npm run test:browser`, where only those apps read Localess from the browser.

## History

All of it before 5.0.0 was released, but for the first row.

| Date       | Rule                                                                                     | Why it changed                                                                                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Before 5.0 | `@localess/client` is for servers only: every token could read and write a space         | Localess got public tokens, for published content only. The framework packages accepted one in the browser                                                                 |
| 2026-12-21 | Token types have a prefix, and the SDK throws for one in the wrong place                 | One call, `localessInit()`, set up rendering and created the client, so a token that was right on the server failed in a browser that never fetched                        |
| 2026-12-23 | Public and Preview tokens accepted everywhere, with a warning                            | A stopgap until the setup was simpler                                                                                                                                      |
| 2026-12-23 | The setup and the client are two calls; `localessInit()` is `defineLocaless()`           | Every app that hydrates needs the setup in the browser, and only an app that fetches there needs the client: before, all of them shipped a token                           |
| 2026-12-23 | Only a browser-only app has a token in the browser                                       | Most Angular apps still had a Public one, for resolvers that run in the browser. They now read the next page's content from that page ([`docs/angular.md`](../angular.md)) |
| 2026-12-23 | A Preview token in a browser throws again                                                | With two calls, the error points at the line that is wrong ([`token-type-guard.md`](../roadmap/token-type-guard.md))                                                       |
| 2026-12-23 | `@localess/client` may run in a browser-only app whose framework has no Localess package | Such an app had no allowed way to fetch                                                                                                                                    |
