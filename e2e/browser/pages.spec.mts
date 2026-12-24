import { expect, type Page, type Route, test } from '@playwright/test';

import { alpha, beta, blueAsset, plain, redAsset, richTextPage } from '../mock-server/fixtures/fields.mts';
import { HOME_TITLES } from '../mock-server/fixtures/home.mts';
import { richText } from '../mock-server/fixtures/rich-text.mts';
import type { Fields, RichTextPage, Target } from '../mock-server/fixtures/schemas.mts';
import { localeNames, space } from '../mock-server/fixtures/space.mts';
import { comparableHtml, contentProblems, LOCALES, markdownHtml, MISSING_PATHS, pageChecks, richTextHtml } from '../page-checks.mts';
import { richTextVariants } from '../rich-text-variants.mts';
import { currentPlayground, markLoaded, MOCK_API, published, richTextOf, settle, stillLoaded, watch, type Watched } from './helpers.mts';

/** The console errors a failed read leaves in any app: the browser's own, and the client's report, after its color code. */
const CLIENT_FAILURE_LOGS = new RegExp(`^(Failed to load resource: |(${String.fromCharCode(27)}\\[\\d+m)?\\[Localess:Client\\])`);

/** The client's error for a `503`, as React logs it once a component caught it. */
const CAUGHT_OUTAGE = /^LocalessApiError: .* failed with 503 /;

/** How long a page has to report an error once the client gave up on a read, were it to report one. */
const AFTER_FAILURE_WAIT = 500;

/** The browser's reads of the page `targets/beta` from the Localess API. */
const TARGET_READ = `${MOCK_API}cdn/v1/spaces/${space.id}/contents/slugs/targets/beta?**`;

/** Said when an app whose pages come from a server or a build reads Localess in the browser: it has no token there. */
const READS = 'reads from the Localess API in the browser, which has no token';

/** Why a test of failing reads from Localess in the browser is skipped. */
const NO_READS = 'only a browser-only app reads Localess in the browser';

/**
 * Answers the browser's requests matching `url` with an API error instead of sending them to the mock, so the failure stays
 * in this test's page while the other tests share the mock. Returns the requests it failed.
 */
async function failBrowserReads(page: Page, url: string, { status }: { status: number }): Promise<string[]> {
  const failed: string[] = [];
  await page.route(url, route => {
    failed.push(route.request().url());
    return route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: status === 404 ? 'NOT_FOUND' : 'UNAVAILABLE', message: 'Failed by the browser test.' } }),
    });
  });
  return failed;
}

/**
 * Opens `path`, waits until it is hydrated, and returns the selectors whose element does not hold exactly the expected HTML, with
 * what it holds, and any script of the fixtures that ran.
 */
async function renderedOnce(page: Page, path: string, expected: Record<string, string>): Promise<{ selector: string; html: string }[]> {
  await page.goto(path);
  await settle(page);
  const problems: { selector: string; html: string }[] = [];
  for (const [selector, html] of Object.entries(expected)) {
    const shown = comparableHtml(await page.locator(selector).first().evaluate(richTextOf));
    if (shown !== html) problems.push({ selector, html: shown });
  }
  if (await page.evaluate(() => 'e2eInjected' in window)) problems.push({ selector: 'window', html: 'ran a script from the content' });
  return problems;
}

test.describe('in a browser', () => {
  for (const path of ['/de/home', '/de/fields/plain']) {
    test(`hydrates ${path} without reading Localess again, and without errors`, async ({ page }) => {
      test.skip(Boolean(currentPlayground().spa), 'a browser-only app reads Localess in the browser: see "in a browser-only app"');
      const watched = watch(page);

      await page.goto(path);
      await settle(page);

      if (path === '/de/home') await expect(page.getByText(HOME_TITLES.de).first()).toBeVisible();
      expect(watched.reads, 'reads from the Localess API in the browser').toEqual([]);
      expect(watched.syncLoads, 'loads of the sync script outside the Visual Editor').toEqual([]);
      expect(watched.errors, 'console errors').toEqual([]);
      expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
    });
  }

  test('shows every kind of rich text and markdown as the reference renderer does, once hydrated', async ({ page }) => {
    const fields = published<Fields>(plain, 'de');
    const watched = watch(page);
    const problems = await renderedOnce(page, '/de/fields/plain', {
      '[data-ll-field="richtext"]': richTextHtml(fields.richtext),
      '[data-e2e="markdown"]': markdownHtml(fields.markdown),
    });
    expect(problems, 'rich text and markdown of the fields page').toEqual([]);
    expect(await renderedOnce(page, '/de/home', { '[data-ll-field="content"]': richTextHtml(richText) }), 'rich text of Home').toEqual([]);
    expect(watched.errors, 'console errors').toEqual([]);
  });

  test('replaces and changes every element of a rich text and a markdown, as the reference renderer does, once hydrated', async ({
    page,
  }) => {
    const watched = watch(page);
    const expected = Object.entries(richTextVariants(published<RichTextPage>(richTextPage, 'de')));
    const problems = await renderedOnce(
      page,
      '/de/rich-text',
      Object.fromEntries(expected.map(([name, html]) => [`[data-e2e="${name}"]`, comparableHtml(html)]))
    );
    expect(problems, 'renderings of the rich text page').toEqual([]);
    expect(watched.errors, 'console errors').toEqual([]);
  });

  for (const [name, href] of [
    ['rich text', 'https://example.com/rich-text'],
    ['markdown', 'https://example.com/markdown'],
  ] as const) {
    test(`asks before a ${name} link of the overridden rendering leaves the site`, async ({ page, context }) => {
      const watched = watch(page);
      const left: string[] = [];
      await context.route('https://example.com/**', route => {
        left.push(route.request().url());
        return route.fulfill({ contentType: 'text/html', body: '<title>Another site</title>' });
      });
      await page.goto('/de/rich-text');
      await settle(page);
      const link = page.locator(`[data-e2e="leave-link"][href="${href}"]`);
      const dialog = page.locator('[data-e2e="leave-dialog"]');
      const ask = async () => {
        await link.click();
        await expect(dialog).toBeVisible();
      };
      const closed = async () => {
        await expect(dialog).toBeHidden();
        await expect(dialog, "the dialog, which stays in Astro's layout only").toHaveCount(
          test.info().project.name.startsWith('astro') ? 1 : 0
        );
      };

      await ask();
      await expect(dialog).toContainText(href);
      await page.locator('[data-e2e="leave-stay"]').click();
      await closed();

      await ask();
      await page.keyboard.press('Escape');
      await closed();
      expect(left, 'left the site without a yes').toEqual([]);
      expect(context.pages()).toHaveLength(1);

      await ask();
      const opened = context.waitForEvent('page');
      await page.locator('[data-e2e="leave-continue"]').click();
      await expect(await opened).toHaveURL(href);
      await closed();
      expect(new URL(page.url()).pathname, 'the page left behind').toBe('/de/rich-text');
      expect(watched.errors, 'console errors').toEqual([]);
    });
  }

  test('opens an internal link of the overridden rendering without asking', async ({ page }) => {
    const watched = watch(page);
    await page.goto('/de/rich-text');
    await settle(page);
    await page.locator('[data-e2e="site-richtext"] [data-e2e="site-link"][href="/en/targets/alpha"]').click();
    await page.waitForURL('**/en/targets/alpha');
    await expect(page.locator('[data-e2e="target"]').first()).toHaveText(published<Target>(alpha, 'en').title);
    expect(watched.errors, 'console errors').toEqual([]);
  });

  for (const [path, asset] of [
    ['/de/fields/plain', redAsset],
    ['/de/fields/translated', blueAsset],
  ] as const) {
    test(`loads the image of the asset field on ${path} from the Localess API`, async ({ page }) => {
      await page.goto(path);
      const image = page.locator('img[data-e2e="asset"]').first();
      await expect(image).toHaveAttribute('src', new RegExp(`/assets/${asset.metadata.id}`));
      await expect
        .poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth))
        .toBe(asset.metadata.width);
      expect(await image.evaluate((element: HTMLImageElement) => element.naturalHeight)).toBe(asset.metadata.height);
    });
  }

  test('builds an asset address in a hydrated component, on the server and in the browser', async ({ page }) => {
    test.skip(test.info().project.name !== 'astro-ssr', 'the other playgrounds hydrate the whole page, with the asset fields in it');
    const watched = watch(page);
    const address = (width: number) => `${MOCK_API}cdn/v1/spaces/${space.id}/assets/images%2Flogo.png?w=${width}`;
    await page.goto('/richtext-test');
    await settle(page);
    const button = page.locator('[data-e2e="asset-width"]');
    await expect(button).toHaveText(address(400));

    await button.click();

    await expect(button).toHaveText(address(800));
    expect(watched.errors, 'console errors').toEqual([]);
  });

  test("switches locale from the header, with the new locale's content and translations", async ({ page }) => {
    const watched = watch(page);
    await page.goto('/de/home');
    await settle(page);
    watched.reads.length = 0;
    await markLoaded(page);

    await page.locator('[data-e2e="locale-fr"]').first().click();
    await page.waitForURL(url => new URL(url).pathname === '/fr');
    await settle(page);

    await expect(page.getByText(HOME_TITLES.fr).first()).toBeVisible();
    for (const [id, name] of Object.entries(localeNames.fr)) {
      await expect(page.locator(`[data-e2e="locale-${id}"]`).first(), `the header's name for ${id}`).toHaveText(name);
    }
    const clientSide = await stillLoaded(page);
    if (!currentPlayground().spa) expect(watched.reads, READS).toEqual([]);
    if (!test.info().project.name.startsWith('astro')) {
      expect(clientSide, 'switched without a full page load').toBe(true);
    }
    expect(watched.errors, 'console errors').toEqual([]);
    expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
  });

  test("switches locale when Localess can't serve the new locale's translations in the browser", async ({ page }) => {
    test.skip(!currentPlayground().spa, NO_READS);
    const watched = watch(page);
    await page.goto('/de/home');
    await settle(page);
    const failed = await failBrowserReads(page, `${MOCK_API}cdn/v1/spaces/${space.id}/translations/fr**`, { status: 503 });

    await page.locator('[data-e2e="locale-fr"]').first().click();
    await page.waitForURL(url => new URL(url).pathname === '/fr');
    await settle(page);

    await expect(page.getByText(HOME_TITLES.fr).first()).toBeVisible();
    const gaveUp = () => watched.errors.some(error => error.includes('getTranslations error'));
    const header = page.locator('[data-e2e="locale-en"]').first();
    await expect
      .poll(
        async () => gaveUp() || (await header.textContent())?.trim() === localeNames.fr.en,
        'the translations loaded, or the client gave up'
      )
      .toBe(true);
    if (gaveUp()) {
      await page.waitForTimeout(AFTER_FAILURE_WAIT);
    }
    const names = gaveUp() ? localeNames.en : localeNames.fr;
    for (const [id, name] of Object.entries(names)) {
      await expect(page.locator(`[data-e2e="locale-${id}"]`).first(), `the header's name for ${id}`).toHaveText(name);
    }
    expect(failed.length, 'failed reads in the browser').toBeGreaterThan(0);
    const unexpected = watched.errors.filter(error => !CLIENT_FAILURE_LOGS.test(error));
    expect(unexpected, 'console errors besides the failed request and the client logging it').toEqual([]);
  });

  test('follows a content link to the linked page in the same locale, through the router', async ({ page }) => {
    const watched = watch(page);
    await page.goto('/de/fields/translated');
    await settle(page);
    watched.reads.length = 0;
    await markLoaded(page);

    await page.locator('[data-e2e="link"]').first().click();
    await page.waitForURL('**/de/targets/beta');
    await settle(page);

    await expect(page.locator('[data-e2e="target"]').first()).toHaveText(published<Target>(beta, 'de').title);
    const clientSide = await stillLoaded(page);
    if (!currentPlayground().spa) expect(watched.reads, READS).toEqual([]);
    if (!test.info().project.name.startsWith('astro')) {
      expect(clientSide, 'navigated without a full page load').toBe(true);
    }
    expect(watched.errors, 'console errors').toEqual([]);
    expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
  });

  test('says that Localess is down when it cannot read the linked page in the browser', async ({ page }) => {
    test.skip(!currentPlayground().spa, NO_READS);
    const watched = watch(page);
    await page.goto('/de/fields/translated');
    await settle(page);
    await markLoaded(page);
    const failed = await failBrowserReads(page, TARGET_READ, { status: 503 });

    await page.locator('[data-e2e="link"]').first().click();
    await page.waitForURL('**/de/targets/beta');

    await expect(page.locator('[data-e2e="error"]').first(), "the app's message that Localess is down").toBeVisible();
    await expect(page.locator('[data-e2e="target"]')).toHaveCount(0);
    await expect(page.locator('[data-e2e="not-found"]'), 'an outage shown as a missing page').toHaveCount(0);
    expect(await stillLoaded(page), 'navigated without a full page load').toBe(true);
    expect(failed.length, "the client's 3 attempts").toBeGreaterThanOrEqual(3);
    expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
  });

  test('shows its missing page, without an uncaught error, when Localess has no linked page in the browser', async ({ page }) => {
    test.skip(!currentPlayground().spa, NO_READS);
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.goto('/de/fields/translated');
    await settle(page);
    await failBrowserReads(page, TARGET_READ, { status: 404 });

    await page.locator('[data-e2e="link"]').first().click();
    await page.waitForURL('**/de/targets/beta');
    await settle(page);

    await expect(page.locator('[data-e2e="not-found"]').first(), "the app's missing page").toBeVisible();
    await expect(page.locator('[data-e2e="target"]')).toHaveCount(0);
    await expect(page.locator('[data-e2e="error"]'), 'a missing page shown as an outage').toHaveCount(0);
    expect(pageErrors, 'uncaught errors').toEqual([]);
  });
});

test.describe('in an Angular app, whose browser reads the next page from the site', () => {
  test.beforeEach(() => {
    test.skip(!/^(angular|analog)-ss/.test(currentPlayground().name), 'the other frameworks bring the data of the next page themselves');
  });

  /** Clicks the link to `targets/beta`, having the site answer the browser's request for that page's data with `answer`. */
  async function followLink(page: Page, answer: (route: Route) => Promise<void>): Promise<{ requests: string[]; watched: Watched }> {
    const requests: string[] = [];
    await page.goto('/de/fields/translated');
    await settle(page);
    await markLoaded(page);
    const watched = watch(page);
    await page.route('**/de/targets/beta', route => {
      requests.push(route.request().resourceType());
      return route.request().resourceType() === 'fetch' ? answer(route) : route.continue();
    });
    await page.locator('[data-e2e="link"]').first().click();
    await page.waitForURL('**/de/targets/beta');
    await settle(page);
    return { requests, watched };
  }

  test('requests the linked page once, for its content and its translations', async ({ page }) => {
    const { requests, watched } = await followLink(page, route => route.continue());

    await expect(page.locator('[data-e2e="target"]').first()).toHaveText(published<Target>(beta, 'de').title);
    expect(requests).toEqual(['fetch']);
    expect(watched.errors, 'console errors').toEqual([]);
  });

  for (const [failure, answer] of [
    ['answers 500', (route: Route) => route.fulfill({ status: 500, body: 'Failed by the browser test.' })],
    ['cannot be reached', (route: Route) => route.abort()],
  ] as const) {
    test(`loads the linked page in full when the site ${failure}`, async ({ page }) => {
      const { requests } = await followLink(page, answer);

      await expect(page.locator('[data-e2e="target"]').first()).toHaveText(published<Target>(beta, 'de').title);
      expect(requests).toEqual(['fetch', 'document']);
      expect(await stillLoaded(page), 'fell back to a full page load').toBe(false);
    });
  }

  test('opens an empty page, without an uncaught error, when the site has no linked page', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    const { requests } = await followLink(page, route => route.fulfill({ status: 404, body: 'Failed by the browser test.' }));

    await expect(page.locator('[data-e2e="target"]')).toHaveCount(0);
    expect(requests).toEqual(['fetch']);
    expect(await stillLoaded(page), 'navigated without a full page load').toBe(true);
    expect(pageErrors, 'uncaught errors').toEqual([]);
  });
});

/** The tokens the browser read the Localess API with, assets aside: the Public token alone, for a browser-only app. */
function readTokens(page: Page): Set<string | null> {
  const tokens = new Set<string | null>();
  page.on('request', request => {
    const url = request.url();
    if (url.startsWith(MOCK_API) && !url.includes('/assets/')) tokens.add(new URL(url).searchParams.get('token'));
  });
  return tokens;
}

test.describe('in a browser-only app', () => {
  test.beforeEach(() => {
    test.skip(!currentPlayground().spa, 'the pages are rendered on a server or at build time: the harness checks their HTML');
  });

  test('refuses a Preview token in place of its Public one, before any read', async ({ page }) => {
    const watched = watch(page);
    let replaced = 0;
    await page.route('**/*', async route => {
      // Nuxt writes its public runtime config, and so the token, in the page; the others have it in a script.
      if (!['document', 'script'].includes(route.request().resourceType()) || route.request().url().startsWith(MOCK_API)) {
        return route.fallback();
      }
      const response = await route.fetch();
      const file = await response.text();
      if (file.includes(space.publicToken)) replaced++;
      return route.fulfill({ response, body: file.replaceAll(space.publicToken, space.previewToken) });
    });

    await page.goto(`/${space.defaultLocale}`);
    // Nuxt shows the error on its error page, the others leave it in the console.
    await expect
      .poll(async () => [...watched.errors, await page.locator('body').textContent()].join('\n'))
      .toContain("can't be used in the browser");
    await settle(page);

    expect(replaced, 'files holding the Public token').toBeGreaterThan(0);
    expect(watched.reads, 'reads from the Localess API in the browser').toEqual([]);
    expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
  });

  for (const locale of LOCALES) {
    test(`renders every page under /${locale} from the browser's reads, with the Public token only`, async ({ page }) => {
      const blocks = currentPlayground().blocks;
      if (!blocks) throw new Error(`${currentPlayground().name} has spa but no blocks`);
      const watched = watch(page);
      const tokens = readTokens(page);
      const problems: string[] = [];

      for (const check of pageChecks(blocks).filter(candidate => candidate.path.split('/')[0] === locale)) {
        await page.goto(`/${check.path}`);
        await settle(page);
        problems.push(...contentProblems(check, await page.content(), false));
      }

      expect(problems, 'what the pages show').toEqual([]);
      expect(watched.reads.length, 'reads from the Localess API in the browser').toBeGreaterThan(0);
      expect([...tokens], 'the tokens the browser read Localess with').toEqual([space.publicToken]);
      expect(watched.syncLoads, 'loads of the sync script outside the Visual Editor').toEqual([]);
      expect(watched.errors, 'console errors').toEqual([]);
      expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
    });
  }

  test(`redirects / to /${space.defaultLocale}`, async ({ page }) => {
    await page.goto('/');
    await page.waitForURL(url => new URL(url).pathname === `/${space.defaultLocale}`);
    await expect(page.getByText(HOME_TITLES[space.defaultLocale]).first()).toBeVisible();
  });

  for (const path of MISSING_PATHS) {
    test(`shows its missing page for /${path}, loaded directly`, async ({ page }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', error => pageErrors.push(error.message));

      await page.goto(`/${path}`);
      await settle(page);

      await expect(page.locator('[data-e2e="not-found"]').first(), "the app's missing page").toBeVisible();
      await expect(page.locator('[data-e2e="error"]'), 'a missing page shown as an outage').toHaveCount(0);
      await expect(page.locator('main[data-ll-id]'), 'a rendered document').toHaveCount(0);
      expect(pageErrors, 'uncaught errors').toEqual([]);
    });
  }

  test('shows its message that Localess is down on a first load, and the page once Localess is back', async ({ page }) => {
    const watched = watch(page);
    const failed = await failBrowserReads(page, TARGET_READ, { status: 503 });

    await page.goto('/de/targets/beta');

    await expect(page.locator('[data-e2e="error"]').first(), "the app's message that Localess is down").toBeVisible();
    await expect(page.locator('[data-e2e="not-found"]'), 'an outage shown as a missing page').toHaveCount(0);
    expect(failed.length, "the client's 3 attempts").toBeGreaterThanOrEqual(3);

    await page.unroute(TARGET_READ);
    await page.reload();
    await expect(page.locator('[data-e2e="target"]').first()).toHaveText(published<Target>(beta, 'de').title);
    await expect(page.locator('[data-e2e="error"]')).toHaveCount(0);
    const { logsCaughtErrors } = currentPlayground();
    const unexpected = watched.errors.filter(error => !CLIENT_FAILURE_LOGS.test(error) && !(logsCaughtErrors && CAUGHT_OUTAGE.test(error)));
    expect(unexpected, 'console errors besides the failed requests and the client logging them').toEqual([]);
    expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
  });
});
