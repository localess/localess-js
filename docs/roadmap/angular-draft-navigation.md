# Drafts after a click in an Angular preview deployment

**Status:** Done, then replaced the same day: the browser now reads the next page's content, drafts included, from that page, so the guard
below is gone from the docs and the playgrounds (step 7 of [browser-token-split.md](browser-token-split.md)) · **Spans:** SDK (this repo)
only, so it has no platform F-number **Recorded:** 2026-12-23, after the Angular split ([browser-token-split.md](browser-token-split.md)).

## Problem

An Angular preview deployment renders drafts on the server, with a Preview token in `app.config.server.ts`. A click on a `routerLink` then
ran the route's resolver in the browser, with the Public token of `app.config.ts`. So the editor saw the draft of the first page, and after
a click the published version of the next one, or a 404 for a page that was never published.

The browser cannot fetch the draft itself: that takes a Preview token, which every visitor of the preview deployment could read.

## Solution

On a page that shows drafts, load the next page in full from the server. The public deployment, from the same build, keeps navigating in the
browser.

1. **The server says that it shows drafts.** Where `app.config.server.ts` adds the draft client, it also writes a flag to `TransferState`:

   ```typescript
   provideAppInitializer(() => inject(TransferState).set(SHOWS_DRAFTS, true)),
   ```

2. **A guard on the content route reads it.** It runs before the resolver, so nothing is fetched in the browser:

   ```typescript
   export const SHOWS_DRAFTS = makeStateKey<boolean>('shows-drafts');

   export const draftPageFromServer: CanActivateFn = (_route, state) => {
     const inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
     if (!inBrowser || !inject(Router).navigated || !inject(TransferState).get(SHOWS_DRAFTS, false)) return true;
     inject(DOCUMENT).location.assign(state.url);
     return false;
   };
   ```

**Where it lives:** in the app. The package's docs show it, and `angular-ssr` and `analog-ssr` use it. In the SDK it would need
`@angular/router` as a new peer dependency, for a dozen lines.

## Tried

A copy of `angular-ssr` with these two changes, one build served twice, opened at `/en`, then `de`, `fr`, back, back, forward:

| Deployment | Titles after each step | Page loads | Reads from the browser |
| ---------- | ---------------------- | ---------- | ---------------------- |
| Preview    | all drafts             | 6          | 0                      |
| Public     | all published          | 1          | 12                     |

## What it costs

- Each click on the preview deployment is a page load, so state kept in the browser is lost and the Visual Editor connects again.
- The back button loads the page as a new entry in the browser's history, so going back and forth several times repeats pages in it.
- A component that fetches in the browser without navigating, such as a search, still gets published content.

## Not chosen

- **Fetch drafts through the app's own server** (an `/api` route holding the Preview token): navigation stays in the browser, but the app
  needs a route per kind of read, written differently for Express and Nitro.
- **No client in the browser on the preview deployment**, with a full page load for every click: needs a build of its own for preview, and
  logs an error on every click.

## Checked by

`e2e/browser/preview.spec.mts` clicks through the preview deployment of all eight SSR playgrounds. It failed in `angular-ssr` and
`analog-ssr` before this change, and passed in the other six, which fetch the next page on their own server.
