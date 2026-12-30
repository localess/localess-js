import { expect, type FrameLocator, type Locator, type Page, test as base } from '@playwright/test';

import { AppApi, type Item, ORIGIN, type Space } from '../localess.mts';
import { type Playground, PLAYGROUNDS } from '../playgrounds.mts';
import { startSite } from './site.mts';

/** The first port of the sites: each test worker has the one at its index. */
const FIRST_PORT = 4710;

/** The document the tests edit, in the space's default locale. */
const DOCUMENT = 'fields/translated';

/** The Visual Editor on {@link DOCUMENT}, with the playground's site in it. */
export class Editor {
  readonly page: Page;
  readonly space: Space;
  readonly document: Item;
  /** What the site logged as an error or threw. */
  readonly errors: string[] = [];
  /** The browser's requests that carried the space's Preview token, which stays on the site's server. */
  readonly leaks: string[] = [];

  constructor(page: Page, space: Space, siteUrl: string) {
    this.page = page;
    this.space = space;
    this.document = this.item(DOCUMENT);
    page.on('request', request => {
      const sent = `${request.url()} ${JSON.stringify(request.headers())} ${request.postData() ?? ''}`;
      if (sent.includes(space.previewToken)) this.leaks.push(request.url().replaceAll(space.previewToken, '***'));
    });
    page.on('pageerror', error => this.errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && message.location().url.startsWith(siteUrl)) this.errors.push(message.text());
    });
  }

  /** The document or folder of the space at `fullSlug`. */
  item(fullSlug: string): Item {
    const item = this.space.items.find(candidate => candidate.fullSlug === fullSlug);
    if (!item) throw new Error(`The space has no ${fullSlug}`);
    return item;
  }

  /** The site, in the editor's iframe. */
  get site(): FrameLocator {
    return this.page.getByTitle('Preview', { exact: true }).contentFrame();
  }

  /** The element of the site marked `data-e2e="<name>"`. */
  shown(name: string): Locator {
    return this.site.locator(`[data-e2e="${name}"]`);
  }

  /** The site's cards, in page order: the one of its `block`, then those of its `blocks`. */
  get cards(): Locator {
    return this.site.locator('[data-ll-schema="card"]');
  }

  /** The form's group of a field with buttons or blocks, by its display name. */
  group(label: string): Locator {
    return this.page.getByRole('group', { name: label, exact: true });
  }

  /** A text field of the form, by its display name. */
  field(label: string): Locator {
    return this.page.getByRole('textbox', { name: label, exact: true });
  }

  /** Opens the document in the Visual Editor, and waits until the site shows it and is connected. */
  async open(): Promise<void> {
    await this.page.goto(`/features/spaces/${this.space.id}/contents/${this.document.id}`);
    await this.page.getByRole('button', { name: 'Visual Editor', exact: true }).click();
    await expect(this.site.locator('[data-ll-schema="fieldsi18n"][data-ll-hook="true"]').first(), 'the site, connected').toBeAttached();
  }

  async save(): Promise<void> {
    await this.page.getByRole('button', { name: /^Save/ }).click();
    await expect(this.page.getByText('Content has been saved in draft.').first()).toBeVisible();
  }

  /** The dialog a picker opened, by its title. */
  dialog(title: string): Locator {
    return this.page.getByRole('dialog').filter({ has: this.page.getByRole('heading', { name: title }) });
  }
}

function currentPlayground(): Playground {
  const name = base.info().project.name;
  const playground = PLAYGROUNDS.find(candidate => candidate.name === name);
  if (!playground) throw new Error(`No playground for the project ${name}`);
  return playground;
}

/** Each test has its own space and its own copy of the site, so tests change and save content side by side. */
export const test = base.extend<{ api: AppApi; editor: Editor }>({
  api: async ({ context }, use) => {
    const api = new AppApi(context.request);
    await api.signIn();
    await use(api);
  },
  editor: async ({ api, context, page }, use, testInfo) => {
    const playground = currentPlayground();
    const space = await api.createSpace(playground.name);
    const { url, stop } = await startSite(playground, space, testInfo.outputPath('site'), FIRST_PORT + testInfo.parallelIndex);
    await api.addEnvironment(space, playground.name, `${url}/{locale}/{fullSlug}`);
    await context.route(
      requested => ![ORIGIN, url].includes(requested.origin),
      route => route.abort()
    );
    await use(new Editor(page, space, url));
    await stop();
  },
});

export { expect };
