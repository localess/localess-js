import { expect, test } from '@playwright/test';

import { draftOnly } from '../mock-server/fixtures/fields.mts';
import { home } from '../mock-server/fixtures/home.mts';
import { title } from '../page-checks.mts';
import { markLoaded, settle, stillLoaded, watch } from './helpers.mts';

test.describe('in a preview deployment', () => {
  test('shows the draft of each page opened from the header, and of the page before it on the way back', async ({ page }) => {
    const watched = watch(page);
    await page.goto('/de/home');
    await settle(page);
    await expect(page.getByText(title(home.draft, 'de')).first()).toBeVisible();
    await markLoaded(page);

    await page.locator('[data-e2e="locale-fr"]').first().click();
    await page.waitForURL(url => url.pathname === '/fr');
    await settle(page);
    await expect(page.getByText(title(home.draft, 'fr')).first()).toBeVisible();

    await page.goBack();
    await page.waitForURL(url => url.pathname === '/de/home');
    await settle(page);
    await expect(page.getByText(title(home.draft, 'de')).first()).toBeVisible();

    if (!test.info().project.name.startsWith('astro')) expect(await stillLoaded(page), 'navigated without a full page load').toBe(true);
    expect(watched.reads, 'reads from the Localess API in the browser, which has no token for drafts').toEqual([]);
    expect(watched.errors, 'console errors').toEqual([]);
    expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
  });

  test('follows a content link to a document that was never published', async ({ page }) => {
    const watched = watch(page);
    await page.goto('/en/fields/edge-cases');
    await settle(page);

    await page.locator('[data-e2e="unpublishedLink"]').first().click();
    await page.waitForURL(`**/en/${draftOnly.fullSlug}`);
    await settle(page);

    await expect(page.locator('[data-e2e="target"]').first()).toHaveText(title(draftOnly.draft, 'en'));
    expect(watched.reads, 'reads from the Localess API in the browser, which has no token for drafts').toEqual([]);
    expect(watched.errors, 'console errors').toEqual([]);
    expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
  });
});
