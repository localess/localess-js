import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/** Set by `app.config.server.ts` on the deployment that shows drafts, and handed to the browser with each page. */
export const SHOWS_DRAFTS = makeStateKey<boolean>('shows-drafts');

/**
 * On a page that shows drafts, opens the next page in full from the server: the browser's Public token reads published
 * content only. Everywhere else, and for the first page, it lets the router go on.
 */
export const draftPageFromServer: CanActivateFn = (_route, state) => {
  const inBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  if (!inBrowser || !inject(Router).navigated || !inject(TransferState).get(SHOWS_DRAFTS, false)) {
    return true;
  }
  inject(DOCUMENT).location.assign(state.url);
  return false;
};
