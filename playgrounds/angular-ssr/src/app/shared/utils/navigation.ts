import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { inject, PLATFORM_ID } from '@angular/core';
import { NavigationError, Router } from '@angular/router';

/**
 * A navigation error handler: when a navigation in the browser fails, because Localess could not be reached, loads its URL
 * as a full page. A prerendered page already holds its content, and a server renders the page itself (answering 500 if it
 * cannot reach Localess either). Only after the first navigation, so a page whose own navigation fails is not reloaded
 * forever. Call it in an injection context, as `withNavigationErrorHandler` does.
 */
export function loadFailedNavigationInFull(error: NavigationError): void {
  if (isPlatformBrowser(inject(PLATFORM_ID)) && inject(Router).navigated) {
    inject(DOCUMENT).location.assign(error.url);
  }
}
