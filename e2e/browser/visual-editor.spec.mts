import { expect, type Frame, type Locator, type Page, test } from '@playwright/test';

import { components, newBlock, teaserCard } from '../mock-server/fixtures/components.mts';
import { alpha, beta, blueAsset, delta, draftOnly, readmeAsset, richTextPage, translated } from '../mock-server/fixtures/fields.mts';
import { home } from '../mock-server/fixtures/home.mts';
import { richText } from '../mock-server/fixtures/rich-text.mts';
import type { Button, Card, Fields, Page as HomePage, RichTextPage } from '../mock-server/fixtures/schemas.mts';
import { heroAsset, space } from '../mock-server/fixtures/space.mts';
import { metadataOf } from '../mock-server/server.mts';
import type { FixtureAsset, FixtureDocument } from '../mock-server/types.mts';
import { comparableHtml, markdownHtml, richTextHtml } from '../page-checks.mts';
import { ASSET_BASE, richTextVariants } from '../rich-text-variants.mts';
import { currentPlayground, EDITOR_PAGE, MOCK_API, MOCK_ORIGIN, published, richTextOf, settle, watch } from './helpers.mts';

const PATH = '/de/fields/translated';

const fields = published<Fields>(translated, 'de');
const [card1, card2] = fields.blocks;

/** How long an event the page must ignore has to show an effect, were it applied: a Server Action's round trip included. */
const IGNORED_EVENT_WAIT = 1000;

/** A message the sync script in the iframe posted to the editor. */
type Message = { owner: 'LOCALESS'; type: string } & Record<string, unknown>;

/** What the links, references and assets of a document point to, by id. */
type Maps = { links: object; references: object; assets: object };

/** An event the editor posts to the page. */
type EditorEvent = { type: string } & Record<string, unknown>;

/** The package each playground's pages name in the handshake's `sdk`. */
function expectedSdk(name: string): string {
  if (/^(next|react|tanstack)/.test(name)) return '@localess/react';
  if (/^(vue|nuxt)/.test(name)) return '@localess/vue';
  if (/^svelte/.test(name)) return '@localess/svelte';
  if (/^astro/.test(name)) return '@localess/astro';
  if (/^(angular|analog)/.test(name)) return '@localess/angular';
  throw new Error(`No SDK for the playground ${name}`);
}

/**
 * Shows `url` the way the Visual Editor does, in the iframe of the mock's editor stand-in, a page on another origin, and
 * returns the iframe's frame once the page in it has rendered its fields, the first element matching `rendered`.
 */
async function openInEditor(page: Page, url: string, rendered = '[data-e2e="text"]'): Promise<Frame> {
  await page.goto(`${EDITOR_PAGE}?src=${encodeURIComponent(url)}`);
  const frame = await (await page.locator('#preview').elementHandle())?.contentFrame();
  if (!frame) throw new Error('The iframe has no frame');
  await frame.locator(rendered).first().waitFor();
  return frame;
}

/** Posts an editor event to the page in the iframe, as the Visual Editor does. */
async function send(page: Page, event: EditorEvent): Promise<void> {
  await page.evaluate(sent => (window as unknown as { e2eEditor: { send: (event: unknown) => void } }).e2eEditor.send(sent), event);
}

/** Every message the editor stand-in took from the page, in order. */
async function messages(page: Page): Promise<Message[]> {
  return page.evaluate(() => (window as unknown as { e2eEditor: { messages: Message[] } }).e2eEditor.messages);
}

/** The messages of `type` the editor stand-in took from the page. */
async function messagesOf(page: Page, type: string): Promise<Message[]> {
  return (await messages(page)).filter(message => message.type === type);
}

/** Clears the messages the editor stand-in took so far. */
async function clearMessages(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { e2eEditor: { messages: Message[] } }).e2eEditor.messages.length = 0;
  });
}

/** Waits until the sync script in `frame` has finished its handshake with the editor stand-in. */
async function connected(page: Page, frame: Frame): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { e2eEditor: { connected: boolean } }).e2eEditor.connected);
  await frame.waitForFunction(() => (window as unknown as { localess?: { inEditor?: boolean } }).localess?.inEditor === true);
}

/** Marks the frame's window, so a later check can tell that it was not reloaded. */
async function markLoaded(frame: Frame): Promise<void> {
  await frame.evaluate(() => {
    (window as unknown as { e2eLoaded: string }).e2eLoaded = 'before the edits';
  });
}

async function wasReloaded(frame: Frame): Promise<boolean> {
  return frame.evaluate(() => (window as unknown as { e2eLoaded?: string }).e2eLoaded !== 'before the edits');
}

/** Waits for the handshake, then sends the `edited` document until `field` shows `text`: the page listens then. */
async function editOnceListening(
  page: Page,
  frame: Frame,
  documentId: string,
  edited: object,
  field: Locator,
  text: string
): Promise<void> {
  await connected(page, frame);
  await expect(async () => {
    await send(page, { type: 'input', documentId, data: edited });
    await expect(field).toHaveText(text, { timeout: 1000 });
  }, 'an input event, once the page listens').toPass();
}

/** Types into the text field of {@link PATH}'s page once it listens. */
async function typeOnceListening(page: Page, frame: Frame): Promise<void> {
  const text = 'Text (typed)';
  await editOnceListening(page, frame, translated.id, { ...fields, text }, frame.locator('[data-e2e="text"]').first(), text);
}

/** Shows the English page of `document` in the editor, and types into its title once it listens. */
async function openPageEdited(
  page: Page,
  baseURL: string | undefined,
  document: FixtureDocument
): Promise<{ frame: Frame; data: HomePage }> {
  const data = { ...published<HomePage>(document, 'en'), title: 'Title (typed)' };
  const root = `[data-ll-id="${data._id}"]`;
  const frame = await openInEditor(page, `${baseURL}/en/${document.fullSlug}`, root);
  await editOnceListening(page, frame, document.id, data, frame.locator(`${root} [data-ll-field="title"]`).first(), data.title);
  return { frame, data };
}

/**
 * The blocks and fields the sync script left without its dashed outline: their selector, `outline-style` and `outline-width`.
 * An element under the mouse or highlighted is left out, as its outline is solid.
 */
async function undashed(frame: Frame): Promise<string[]> {
  return frame.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-ll-id], [data-ll-field]')]
      .filter(element => !element.matches(':hover, .ll-hover-highlight, [data-ll-selected]'))
      .map(element => ({ element, style: getComputedStyle(element) }))
      .filter(({ style }) => style.outlineStyle !== 'dashed' || style.outlineWidth !== '2px')
      .map(({ element, style }) => {
        const id = element.getAttribute('data-ll-id');
        const field = element.getAttribute('data-ll-field');
        const selector = id
          ? `[data-ll-id="${id}"]`
          : `[data-ll-field="${field}"] in [data-ll-id="${element.closest('[data-ll-id]')?.getAttribute('data-ll-id')}"]`;
        return `${element.tagName.toLowerCase()}${selector}: ${style.outlineStyle} ${style.outlineWidth}`;
      })
  );
}

/** The `data-action` of each toolbar button the sync script shows, or `[]` when its toolbar is hidden. */
async function toolbarActions(frame: Frame): Promise<string[]> {
  return frame.evaluate(() => {
    const host = document.querySelector<HTMLElement>('localess-toolbar');
    if (!host || host.style.display === 'none') return [];
    return [...(host.shadowRoot?.querySelectorAll<HTMLElement>('button') ?? [])].map(button => button.dataset['action'] ?? '');
  });
}

/** The `blocks` list's cards the page shows, in order: each card's id and the title it shows. */
async function cards(frame: Frame): Promise<[string, string][]> {
  return frame.evaluate(
    prefix =>
      [...document.querySelectorAll('[data-ll-id]')]
        .filter(element => element.getAttribute('data-ll-id')?.startsWith(prefix))
        .map(
          element =>
            [
              element.getAttribute('data-ll-id') ?? '',
              (element.querySelector('[data-ll-field="title"]') ?? element).textContent?.trim() ?? '',
            ] as [string, string]
        ),
    `${fields._id}-block-`
  );
}

/**
 * Selects the block `id` as the editor does, clicks `action` in its toolbar (twice for `remove`), and checks that the editor got
 * the `blockAction`.
 */
async function clickBlockAction(page: Page, frame: Frame, id: string, action: string): Promise<void> {
  await send(page, { type: 'enterSchema', id, schema: 'card' });
  const button = frame.locator(`localess-toolbar button[data-action="${action}"]`);
  await clearMessages(page);
  await button.click();
  if (action === 'remove') await button.click();
  await expect
    .poll(() => messagesOf(page, 'blockAction'), `${action} on ${id}`)
    .toEqual([{ owner: 'LOCALESS', type: 'blockAction', id, action }]);
}

test.describe('in the Visual Editor', () => {
  test('marks the blocks and fields the editor can select', async ({ page, baseURL }) => {
    const frame = await openInEditor(page, `${baseURL}${PATH}`);

    await expect(frame.locator(`[data-ll-id="${fields._id}"]`).first()).toHaveAttribute('data-ll-schema', fields._schema);
    await expect(frame.locator('[data-e2e="text"]').first()).toHaveAttribute('data-ll-field', 'text');
    await expect(frame.locator(`[data-ll-id="${fields.block._id}"]`).first()).toHaveAttribute('data-ll-schema', fields.block._schema);
  });

  test.describe('with the sync script', () => {
    test.beforeEach(() => {
      test.skip(currentPlayground().liveEditing === false, 'no live editing');
    });

    test('connects to the editor, naming its SDK, and reports the blocks on the page', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await connected(page, frame);

      const [ping, ...pings] = await messagesOf(page, 'ping');
      expect(pings, 'more pings').toEqual([]);
      expect(ping.protocol, 'the protocol').toBe(1);
      expect(ping.sdk, 'the SDK').toMatch(new RegExp(`^${expectedSdk(currentPlayground().name)}@\\d+\\.\\d+\\.\\d+`));
      expect(ping.scriptOrigin, 'where the script came from').toBe(MOCK_ORIGIN);
      await expect.poll(async () => (await messagesOf(page, 'blocks')).at(-1)?.ids, 'the blocks reported').toContain(fields._id);

      await expect(frame.locator(`[data-ll-id="${fields._id}"]`).first()).toHaveAttribute('data-ll-hook', 'true');
      await expect(frame.locator('style#localess-css-sync'), "the sync script's styles").toHaveCount(1);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('outlines every block and field', async ({ page, baseURL }) => {
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await connected(page, frame);
      await page.mouse.move(1200, 700);

      expect(await frame.locator('[data-ll-id], [data-ll-field]').count(), 'blocks and fields').toBeGreaterThanOrEqual(5);
      await expect.poll(() => undashed(frame), 'blocks and fields without a dashed outline').toEqual([]);
    });

    test('tells the editor which block and field the mouse is over, outlining it in full', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await connected(page, frame);
      const text = frame.locator('[data-e2e="text"]').first();

      await clearMessages(page);
      await text.hover();
      await expect
        .poll(() => messagesOf(page, 'hoverSchema'), 'hoverSchema for the block, then its field')
        .toEqual([
          { owner: 'LOCALESS', type: 'hoverSchema', id: fields._id, schema: fields._schema },
          { owner: 'LOCALESS', type: 'hoverSchema', id: fields._id, schema: fields._schema, field: 'text' },
        ]);
      expect(await text.evaluate(element => getComputedStyle(element).outlineStyle), 'the outline under the mouse').toBe('solid');

      await page.mouse.move(1200, 700);
      await expect
        .poll(() => messagesOf(page, 'leaveSchema'), 'leaveSchema for the field, then its block')
        .toEqual([
          { owner: 'LOCALESS', type: 'leaveSchema', id: fields._id, schema: fields._schema, field: 'text' },
          { owner: 'LOCALESS', type: 'leaveSchema', id: fields._id, schema: fields._schema },
        ]);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('selects what is clicked, without following a link in it', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await connected(page, frame);
      await markLoaded(frame);

      await clearMessages(page);
      await frame.locator(`[data-ll-id="${card2._id}"]`).first().click();
      await expect
        .poll(() => messagesOf(page, 'selectSchema'), 'selectSchema for the card')
        .toEqual([expect.objectContaining({ type: 'selectSchema', id: card2._id, schema: card2._schema })]);

      await clearMessages(page);
      await frame.locator('[data-e2e="link"]').first().click();
      await expect
        .poll(() => messagesOf(page, 'selectSchema'), 'selectSchema for the link field')
        .toEqual([expect.objectContaining({ type: 'selectSchema', id: fields._id, schema: fields._schema })]);
      await frame.waitForTimeout(IGNORED_EVENT_WAIT);
      expect(new URL(frame.url()).pathname, 'where the iframe is, after a click on a link').toBe(PATH);
      expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('selects a block with no component, by its fallback', async ({ page, baseURL }) => {
      const { blocks } = currentPlayground();
      test.skip(blocks?.fallback === 'hidden', 'it shows nothing to select');
      const watched = watch(page);
      const shown = `[data-ll-id="${newBlock._id}"]`;
      const frame = await openInEditor(page, `${baseURL}/en/components`, shown);
      await connected(page, frame);

      await clearMessages(page);
      await frame.locator(shown).click();
      await expect
        .poll(() => messagesOf(page, 'selectSchema'), 'selectSchema for the block')
        .toEqual([expect.objectContaining({ type: 'selectSchema', id: newBlock._id, schema: newBlock._schema })]);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('highlights the block and field the editor hovers and selects, through an edit', async ({ page, baseURL }) => {
      const appliesEdits = currentPlayground().liveEditing !== 'reload';
      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await markLoaded(frame);
      if (appliesEdits) await typeOnceListening(page, frame);
      else await connected(page, frame);
      const block = frame.locator(`[data-ll-id="${card1._id}"]`).first();
      const text = frame.locator('[data-e2e="text"]').first();

      await send(page, { type: 'hoverSchema', id: fields._id, schema: fields._schema, field: 'text' });
      await expect(text, 'the field the editor hovers').toHaveClass(/\bll-hover-highlight\b/);
      await send(page, { type: 'hoverSchema', id: card1._id, schema: card1._schema });
      await expect(block, 'the block the editor hovers').toHaveClass(/\bll-hover-highlight\b/);
      await expect(text, 'the field the editor hovered before').not.toHaveClass(/\bll-hover-highlight\b/);
      await send(page, { type: 'enterSchema', id: card1._id, schema: card1._schema });
      await expect(block, 'the block the editor selects').toHaveAttribute('data-ll-selected', 'true');
      await frame.waitForTimeout(IGNORED_EVENT_WAIT);
      await expect(text, 'after the selection events').toHaveText(appliesEdits ? 'Text (typed)' : fields.text);

      if (appliesEdits) {
        const edited: Fields = { ...fields, text: 'Text (typed again)', blocks: [{ ...card1, title: 'Block 1 (typed)' }, card2] };
        await send(page, { type: 'input', documentId: translated.id, data: edited });
        await expect(text).toHaveText('Text (typed again)');
        await expect(block).toContainText('Block 1 (typed)');
        await expect(block, 'the highlight, after the edit').toHaveClass(/\bll-hover-highlight\b/);
        await expect(block, 'the selection, after the edit').toHaveAttribute('data-ll-selected', 'true');
      }

      await send(page, { type: 'leaveSchema' });
      await expect(frame.locator('.ll-hover-highlight'), 'highlights, once the editor leaves').toHaveCount(0);
      await send(page, { type: 'enterSchema', id: fields._id, schema: fields._schema, root: true });
      await expect(frame.locator('[data-ll-selected]'), 'selections, once the editor enters the root').toHaveCount(0);

      expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('shows the actions a selected block allows, and sends the one clicked', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await connected(page, frame);
      await send(page, { type: 'change', documentId: translated.id, data: fields });

      const cases: [string, string[]][] = [
        [card1._id, ['moveDown', 'duplicate', 'remove']],
        [card2._id, ['moveUp', 'duplicate', 'remove']],
        [fields.block._id, ['remove']],
        [fields._id, []],
      ];
      for (const [id, actions] of cases) {
        await send(page, { type: 'enterSchema', id, schema: 'card' });
        await expect.poll(() => toolbarActions(frame), `the actions of ${id}`).toEqual(actions);
      }

      await send(page, { type: 'enterSchema', id: card2._id, schema: card2._schema });
      await expect.poll(() => toolbarActions(frame)).toEqual(['moveUp', 'duplicate', 'remove']);
      await clearMessages(page);
      await frame.locator('localess-toolbar button[data-action="duplicate"]').click();
      await expect
        .poll(() => messagesOf(page, 'blockAction'))
        .toEqual([{ owner: 'LOCALESS', type: 'blockAction', id: card2._id, action: 'duplicate' }]);

      await clearMessages(page);
      const remove = frame.locator('localess-toolbar button[data-action="remove"]');
      await remove.click();
      await expect(remove, 'the delete button, waiting for a second click').toHaveText('Delete?');
      expect(await messagesOf(page, 'blockAction'), 'after one click on delete').toEqual([]);
      await remove.click();
      await expect
        .poll(() => messagesOf(page, 'blockAction'))
        .toEqual([{ owner: 'LOCALESS', type: 'blockAction', id: card2._id, action: 'remove' }]);
      expect(await messagesOf(page, 'selectSchema'), 'selections by the toolbar clicks').toEqual([]);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('connects again after the page reloads', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await connected(page, frame);
      await markLoaded(frame);
      await clearMessages(page);

      await frame.evaluate(() => setTimeout(() => location.reload(), 0));

      await expect.poll(() => wasReloaded(frame).catch(() => false), 'reloaded the page').toBe(true);
      await expect
        .poll(async () => (await messages(page)).map(message => message.type).filter(type => type === 'unload' || type === 'ping'))
        .toEqual(['unload', 'ping']);
      await connected(page, frame);
      await expect.poll(async () => (await messagesOf(page, 'blocks')).at(-1)?.ids, 'the blocks reported again').toContain(fields._id);
      await expect(frame.locator(`[data-ll-id="${fields._id}"]`).first(), 'the document, hooked again').toHaveAttribute(
        'data-ll-hook',
        'true'
      );
      expect(watched.errors, 'console errors').toEqual([]);
    });
  });

  test.describe('after a block action', () => {
    test.beforeEach(() => {
      const { liveEditing } = currentPlayground();
      test.skip(liveEditing === false || liveEditing === 'reload', 'applies no edit');
    });

    /** Opens the page, waits until it listens, and sends it the document, as the editor does on connecting. */
    async function openEdited(page: Page, baseURL: string | undefined): Promise<Frame> {
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await typeOnceListening(page, frame);
      await send(page, { type: 'change', documentId: translated.id, data: fields });
      await expect(frame.locator('[data-e2e="text"]').first()).toHaveText(fields.text);
      return frame;
    }

    test('moves a card down and up again, each card keeping its own content and the selection', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openEdited(page, baseURL);
      const moved = frame.locator(`[data-ll-id="${card1._id}"]`).first();

      await clickBlockAction(page, frame, card1._id, 'moveDown');
      // The page may change in any way before the editor's answer: the script still scrolls to the card once it moved.
      await frame.evaluate(async () => {
        document.body.append(document.createElement('i'));
        await new Promise(resolve => setTimeout(resolve, 50));
      });
      await send(page, { type: 'change', documentId: translated.id, data: { ...fields, blocks: [card2, card1] } });
      await expect
        .poll(() => cards(frame), 'the cards, after moving the first down')
        .toEqual([
          [card2._id, card2.title],
          [card1._id, card1.title],
        ]);
      await expect(moved, 'the moved card, still selected').toHaveAttribute('data-ll-selected', 'true');
      await expect.poll(() => toolbarActions(frame), 'its actions, now last').toEqual(['moveUp', 'duplicate', 'remove']);

      await clickBlockAction(page, frame, card1._id, 'moveUp');
      await send(page, { type: 'change', documentId: translated.id, data: fields });
      await expect
        .poll(() => cards(frame), 'the cards, after moving it back up')
        .toEqual([
          [card1._id, card1.title],
          [card2._id, card2.title],
        ]);
      await expect(moved, 'the moved card, still selected').toHaveAttribute('data-ll-selected', 'true');
      await expect.poll(() => toolbarActions(frame), 'its actions, first again').toEqual(['moveDown', 'duplicate', 'remove']);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('duplicates a card, the copy hooked and selectable', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openEdited(page, baseURL);
      const copy: Card = { ...card2, _id: `${card2._id}-copy` };

      await clickBlockAction(page, frame, card2._id, 'duplicate');
      await send(page, { type: 'change', documentId: translated.id, data: { ...fields, blocks: [card1, card2, copy] } });
      await expect
        .poll(() => cards(frame), 'the cards, with the copy after the original')
        .toEqual([
          [card1._id, card1.title],
          [card2._id, card2.title],
          [copy._id, copy.title],
        ]);
      const copied = frame.locator(`[data-ll-id="${copy._id}"]`).first();
      await expect(copied, 'the copy, hooked').toHaveAttribute('data-ll-hook', 'true');
      await expect(frame.locator(`[data-ll-id="${card2._id}"]`).first(), 'the original, still selected').toHaveAttribute(
        'data-ll-selected',
        'true'
      );
      await expect
        .poll(() => toolbarActions(frame), 'its actions, now in the middle')
        .toEqual(['moveUp', 'moveDown', 'duplicate', 'remove']);

      await clearMessages(page);
      await copied.click();
      await expect
        .poll(() => messagesOf(page, 'selectSchema'), 'selectSchema for the copy')
        .toEqual([expect.objectContaining({ type: 'selectSchema', id: copy._id })]);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('removes a card, then the single block, clearing the selection', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openEdited(page, baseURL);

      await clickBlockAction(page, frame, card1._id, 'remove');
      await send(page, { type: 'change', documentId: translated.id, data: { ...fields, blocks: [card2] } });
      await send(page, { type: 'enterSchema', id: fields._id, schema: fields._schema, root: true });
      await expect.poll(() => cards(frame), 'the cards, after removing the first').toEqual([[card2._id, card2.title]]);
      await expect(frame.locator('[data-ll-selected]'), 'selections').toHaveCount(0);
      await expect.poll(() => toolbarActions(frame), 'the toolbar').toEqual([]);

      const { block, ...withoutBlock } = fields;
      await clickBlockAction(page, frame, block._id, 'remove');
      await send(page, { type: 'change', documentId: translated.id, data: { ...withoutBlock, blocks: [card2] } });
      await send(page, { type: 'enterSchema', id: fields._id, schema: fields._schema, root: true });
      await expect(frame.locator(`[data-ll-id="${block._id}"]`), 'the removed single block').toHaveCount(0);
      await expect(frame.locator('[data-e2e="text"]').first(), 'the rest of the page').toHaveText(fields.text);
      await expect.poll(() => cards(frame), 'the cards').toEqual([[card2._id, card2.title]]);
      expect(watched.errors, 'console errors').toEqual([]);
    });
  });

  test('applies live edits of its own document, without reloading', async ({ page, baseURL }) => {
    const playground = currentPlayground();
    const watched = watch(page);
    const frame = await openInEditor(page, `${baseURL}${PATH}`);

    if (playground.liveEditing === false) {
      await settle(page);
      expect(watched.syncLoads, 'loads of the sync script by a page without live editing').toEqual([]);
      return;
    }
    if (playground.liveEditing === 'reload') {
      await connected(page, frame);
      await markLoaded(frame);
      await send(page, { type: 'input', documentId: translated.id, data: { ...fields, text: 'Text (typed)' } });
      await send(page, { type: 'change', documentId: translated.id, data: { ...fields, text: 'Text (typed)' } });
      await frame.waitForTimeout(IGNORED_EVENT_WAIT);
      await expect(frame.locator('[data-e2e="text"]').first(), 'a page that applies no edit').toHaveText(fields.text);
      expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      expect(watched.syncLoads.length, 'loads of the sync script, for selecting blocks').toBeGreaterThan(0);
      expect(watched.errors, 'console errors').toEqual([]);
      expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
      return;
    }

    await connected(page, frame);
    await markLoaded(frame);
    const text = frame.locator('[data-e2e="text"]').first();
    const textarea = frame.locator('[data-e2e="textarea"]').first();
    await typeOnceListening(page, frame);

    await send(page, {
      type: 'change',
      documentId: translated.id,
      data: { ...fields, text: 'Text (typed)', textarea: 'Textarea (changed)' },
    });
    await expect(textarea, 'a change event').toHaveText('Textarea (changed)');

    await send(page, { type: 'input', documentId: 'another-document', data: { ...fields, text: 'Text (another document)' } });
    await frame.waitForTimeout(IGNORED_EVENT_WAIT);
    await expect(text, 'after an event for another document').toHaveText('Text (typed)');

    expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
    expect(watched.syncLoads.length, 'loads of the sync script').toBeGreaterThan(0);
    expect(watched.errors, 'console errors').toEqual([]);
    expect(watched.leaks, 'requests carrying the Preview token').toEqual([]);
  });

  test('applies live edits of a rich text and a markdown field', async ({ page, baseURL }) => {
    const playground = currentPlayground();
    test.skip(playground.liveEditing !== true && playground.liveEditing !== undefined, 'applies no edit');
    const watched = watch(page);
    const frame = await openInEditor(page, `${baseURL}${PATH}`);
    await markLoaded(frame);
    await typeOnceListening(page, frame);
    const shown = async (selector: string) => comparableHtml(await frame.locator(selector).first().evaluate(richTextOf));

    const bold: Fields['richtext'] = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Now ' },
            { type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
          ],
        },
      ],
    };
    for (const [richtext, markdown] of [
      [bold, 'Now *italic*'],
      [richText, '## Now a heading\n\n- and\n- a list'],
      [fields.richtext, fields.markdown],
    ] as const) {
      await send(page, { type: 'input', documentId: translated.id, data: { ...fields, richtext, markdown } });
      await expect.poll(() => shown('[data-ll-field="richtext"]'), 'the rich text').toBe(richTextHtml(richtext));
      await expect.poll(() => shown('[data-e2e="markdown"]'), 'the markdown').toBe(markdownHtml(markdown));
    }

    expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
    expect(watched.errors, 'console errors').toEqual([]);
  });

  test.describe('an edit that points to other targets', () => {
    test.beforeEach(() => {
      const { liveEditing } = currentPlayground();
      test.skip(liveEditing === false || liveEditing === 'reload', 'applies no edit');
    });

    const shown = (frame: Frame, marker: string): Locator => frame.locator(`[data-e2e="${marker}"]`);

    /** The maps the editor sends with an edit that points to these documents and assets, as a draft fetch in `de` answers them. */
    function mapsOf(targets: { links?: FixtureDocument[]; references?: FixtureDocument[]; assets?: FixtureAsset[] }): Maps {
      const { links = [], references = [], assets = [] } = targets;
      return {
        links: Object.fromEntries(links.map(item => [item.id, metadataOf(item)])),
        references: Object.fromEntries(
          references.map(item => [item.id, { ...metadataOf(item), locale: 'de', data: item.draft['de'] ?? item.draft['en'] }])
        ),
        assets: Object.fromEntries(assets.map(item => [item.uri, item.metadata])),
      };
    }

    /** Checks that the page shows `asset` whole: its address in the space, its metadata, and that the browser loaded it. */
    async function expectImage(frame: Frame, asset: FixtureAsset): Promise<void> {
      const image = shown(frame, 'asset');
      const { name, alt = '', width, height } = asset.metadata;
      await expect(image, 'the image').toHaveAttribute('src', `${ASSET_BASE}${asset.uri}`);
      await expect(image, 'its alt text').toHaveAttribute('alt', alt);
      await expect(image, 'its width').toHaveAttribute('width', String(width));
      await expect(image, 'its height').toHaveAttribute('height', String(height));
      await expect(image, 'its loaded width').toHaveJSProperty('naturalWidth', width);
      await expect(shown(frame, 'asset-name'), 'its name').toHaveText(name);
    }

    test('resolves links, references and assets the page did not know, without a save', async ({ page, baseURL }) => {
      const maps = mapsOf({ links: [delta], references: [delta, draftOnly], assets: [heroAsset, readmeAsset] });
      const query = 'locale=de&resolveLink=true&resolveReference=true&resolveAsset=true';
      const fetched = await page.request.get(
        `${MOCK_API}cdn/v1/spaces/${space.id}/contents/slugs/${translated.fullSlug}?${query}&token=${space.publicToken}`
      );
      const known = (await fetched.json()) as Maps;
      expect(known.links, 'the links the page knows').not.toHaveProperty([delta.id]);
      for (const { id } of [delta, draftOnly]) expect(known.references, 'the references the page knows').not.toHaveProperty([id]);
      expect(known.assets, 'the assets the page knows').not.toHaveProperty([heroAsset.uri]);

      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await markLoaded(frame);
      await typeOnceListening(page, frame);

      const edited: Fields = {
        ...fields,
        text: 'Text (new targets)',
        link: { kind: 'link', type: 'content', target: '_self', uri: delta.id },
        reference: { kind: 'reference', uri: draftOnly.id },
        references: [
          { kind: 'reference', uri: delta.id },
          { kind: 'reference', uri: draftOnly.id },
        ],
        asset: { kind: 'asset', uri: heroAsset.uri },
        assets: [
          { kind: 'asset', uri: readmeAsset.uri },
          { kind: 'asset', uri: heroAsset.uri },
        ],
      };
      const showsNewTargets = async (text: string) => {
        await expect(shown(frame, 'text')).toHaveText(text);
        await expect(shown(frame, 'link'), 'the link').toHaveAttribute('href', `/de/${delta.fullSlug}`);
        await expect(shown(frame, 'reference'), 'the reference').toHaveText('Draft only (en)');
        await expect(shown(frame, 'references'), 'the references').toHaveText(['Delta (de)', 'Draft only (en)']);
        await expectImage(frame, heroAsset);
        await expect(shown(frame, 'assets'), 'the assets').toHaveText([readmeAsset.metadata.name, heroAsset.metadata.name]);
      };

      await send(page, { type: 'change', documentId: translated.id, data: edited, ...maps });
      await showsNewTargets('Text (new targets)');
      await send(page, { type: 'input', documentId: translated.id, data: { ...edited, text: 'Text (without maps)' } });
      await showsNewTargets('Text (without maps)');

      expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('changes a link to another site, clears every target, and puts them back', async ({ page, baseURL }) => {
      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await markLoaded(frame);
      await typeOnceListening(page, frame);
      const maps = mapsOf({ links: [beta], references: [alpha, beta], assets: [blueAsset] });
      const link = shown(frame, 'link');

      const outside: Fields = { ...fields, link: { kind: 'link', type: 'url', target: '_blank', uri: 'https://example.com/edited' } };
      await send(page, { type: 'change', documentId: translated.id, data: outside, ...maps, links: {} });
      await expect(link, 'the link to another site').toHaveAttribute('href', 'https://example.com/edited');
      await expect(link, 'the link to another site').toHaveAttribute('target', '_blank');
      await expect(link, "the link's type").toHaveText('url');

      const targets = ['link', 'reference', 'references', 'asset', 'assets'];
      const cleared = Object.fromEntries(Object.entries(fields).filter(([name]) => !targets.includes(name)));
      await send(page, { type: 'change', documentId: translated.id, data: cleared, ...mapsOf({}) });
      await expect(link, 'the cleared link').toHaveAttribute('href', '#');
      await expect(link, 'the cleared link').not.toHaveAttribute('target', '_blank');
      await expect(shown(frame, 'reference'), 'the cleared reference').toHaveText('none');
      for (const marker of ['references', 'asset', 'asset-name', 'assets']) {
        await expect(shown(frame, marker), `the cleared ${marker}`).toHaveCount(0);
      }

      await send(page, { type: 'change', documentId: translated.id, data: fields, ...maps });
      await expect(link, 'the link put back').toHaveAttribute('href', `/de/${beta.fullSlug}`);
      await expect(link, 'the link put back').not.toHaveAttribute('target', '_blank');
      await expect(link, "the link's type").toHaveText('content');
      await expect(shown(frame, 'reference'), 'the reference put back').toHaveText('Alpha (de)');
      await expect(shown(frame, 'references'), 'the references put back').toHaveText(['Alpha (de)', 'Beta (de)']);
      await expectImage(frame, blueAsset);
      await expect(shown(frame, 'assets'), 'the assets put back').toHaveText([blueAsset.metadata.name]);

      expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      expect(watched.errors, 'console errors').toEqual([]);
    });
  });

  test('applies live edits to every way a page renders a rich text and a markdown', async ({ page, baseURL }) => {
    const playground = currentPlayground();
    test.skip(playground.liveEditing !== true && playground.liveEditing !== undefined, 'applies no edit');
    const watched = watch(page);
    const frame = await openInEditor(page, `${baseURL}/de/${richTextPage.fullSlug}`, '[data-e2e="default-richtext"]');
    await markLoaded(frame);
    await connected(page, frame);
    const data = published<RichTextPage>(richTextPage, 'de');
    const edited: Partial<RichTextPage> = {
      richtext: {
        type: 'doc',
        content: [
          { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Now a heading' }] },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Now ' },
              { type: 'text', text: 'bold', marks: [{ type: 'bold' }] },
              { type: 'text', text: ' and a ' },
              { type: 'text', text: 'link', marks: [{ type: 'link', attrs: { href: 'https://example.com/edited' } }] },
            ],
          },
        ],
      },
      markdown: '1. Now *italic*\n2. and `code`\n\n> [quoted](https://example.com/quoted)',
    };

    for (const fields of [{ ...data, ...edited }, data]) {
      await expect(async () => {
        await send(page, { type: 'input', documentId: richTextPage.id, data: fields });
        await expect(frame.locator('[data-e2e="default-richtext"]')).toContainText(fields === data ? 'H1' : 'Now a heading', {
          timeout: 1000,
        });
      }, 'an input event, once the page listens').toPass();
      for (const [name, html] of Object.entries(richTextVariants(fields))) {
        const shown = async () => comparableHtml(await frame.locator(`[data-e2e="${name}"]`).evaluate(richTextOf));
        await expect.poll(shown, name).toBe(comparableHtml(html));
      }
      const leaving = frame.locator('[data-e2e^="site-"] [data-e2e="leave-link"]');
      await expect(leaving, "links to other sites in the site's own rendering").toHaveCount(2);
    }

    expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
    expect(watched.errors, 'console errors').toEqual([]);
  });

  test('hooks a block an edit adds', async ({ page, baseURL }) => {
    const playground = currentPlayground();
    test.skip(playground.liveEditing !== true && playground.liveEditing !== undefined, 'applies no edit');
    const frame = await openInEditor(page, `${baseURL}${PATH}`);
    await typeOnceListening(page, frame);
    const added: Card = { _id: 'e2e-fields-translated-block-3', _schema: 'card', title: 'Block 3 (added)' };

    await send(page, { type: 'change', documentId: translated.id, data: { ...fields, blocks: [card1, card2, added] } });
    const block = frame.locator(`[data-ll-id="${added._id}"]`).first();
    await expect(block, 'the added block').toContainText(added.title);
    await expect(block, 'the added block, hooked').toHaveAttribute('data-ll-hook', 'true');

    await clearMessages(page);
    await block.click();
    await expect
      .poll(() => messagesOf(page, 'selectSchema'), 'selectSchema for the added block')
      .toEqual([expect.objectContaining({ type: 'selectSchema', id: added._id })]);
  });

  test.describe('a block type the page has never shown', () => {
    test.beforeEach(() => {
      const { liveEditing } = currentPlayground();
      test.skip(liveEditing === false || liveEditing === 'reload', 'applies no edit');
    });

    /** Checks that the added block is hooked, and that a click on it selects it. */
    async function expectSelectable(page: Page, block: Locator, id: string, schema: string): Promise<void> {
      await expect(block, `the added ${schema}, hooked`).toHaveAttribute('data-ll-hook', 'true');
      await clearMessages(page);
      await block.click();
      await expect
        .poll(() => messagesOf(page, 'selectSchema'), `selectSchema for the added ${schema}`)
        .toEqual([expect.objectContaining({ type: 'selectSchema', id, schema })]);
    }

    test('renders with its component, loaded then where the playground loads it lazily', async ({ page, baseURL }) => {
      const watched = watch(page);
      const { frame, data } = await openPageEdited(page, baseURL, components);
      await markLoaded(frame);
      await settle(page);
      await expect(frame.locator('[data-ll-schema="Button"]'), 'buttons before the edit').toHaveCount(0);
      const scripts: string[] = [];
      page.on('request', request => {
        if (request.resourceType() === 'script') scripts.push(request.url());
      });

      const added: Button = { _id: 'e2e-components-button-added', _schema: 'Button', label: 'Added button', type: 'primary' };
      await send(page, { type: 'change', documentId: components.id, data: { ...data, buttons: [added] } });
      const button = frame.locator(`[data-ll-id="${added._id}"]`).first();
      await expect(button, 'the added button').toHaveText(added.label);
      if (currentPlayground().lazyComponents) expect(scripts, "the scripts loaded for the button's component").not.toEqual([]);
      await expectSelectable(page, button, added._id, added._schema);

      expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      expect(watched.errors, 'console errors').toEqual([]);
    });

    test('renders by its folder component, or as a block with none, next to the rest of the page', async ({ page, baseURL }) => {
      const { blocks } = currentPlayground();
      const watched = watch(page);
      const { frame, data } = await openPageEdited(page, baseURL, home);
      await markLoaded(frame);

      const teaser = { ...teaserCard, _id: 'e2e-home-teaser-added' };
      const unknown = { ...newBlock, _id: 'e2e-home-new-block-added' };
      const title = 'Title (with new blocks)';
      await send(page, { type: 'change', documentId: home.id, data: { ...data, title, blocks: [teaser, unknown] } });
      await expect(frame.locator(`[data-ll-id="${data._id}"] [data-ll-field="title"]`).first()).toHaveText(title);

      for (const added of [teaser, unknown]) {
        const block = frame.locator(`[data-ll-id="${added._id}"]`).first();
        if (added === teaser && blocks?.registry === 'folder') {
          await expect(block, 'the added teaser card').toContainText(teaser.title);
          await expect(block, 'the added teaser card').not.toContainText('No component for schema');
        } else if (blocks?.fallback === 'hidden') {
          await frame.waitForTimeout(IGNORED_EVENT_WAIT);
          await expect(block, `the added ${added._schema}, hidden`).toHaveCount(0);
          await expect(frame.locator('body'), `the added ${added._schema}, hidden`).not.toContainText(added._schema);
          continue;
        } else if (blocks?.fallback === 'component') {
          await expect(block, `the fallback component of ${added._schema}`).toHaveAttribute('data-e2e', 'fallback');
          await expect(block, `the fallback component of ${added._schema}`).toContainText(added._schema);
        } else {
          await expect(block, `the message for ${added._schema}`).toContainText(`No component for schema ${added._schema}.`);
        }
        await expectSelectable(page, block, added._id, added._schema);
      }

      for (const button of data.buttons ?? []) {
        await expect(frame.locator(`[data-ll-id="${button._id}"]`).first(), 'a button from before the edit').toHaveText(button.label);
      }
      expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      expect(watched.errors, 'console errors').toEqual([]);
    });
  });

  test('shows an edit the editor sent before the page was reached by client-side navigation', async ({ page, baseURL }) => {
    test.skip(currentPlayground().liveEditing === false, 'no live editing');
    test.skip(test.info().project.name.startsWith('astro'), 'Astro loads every page in full, so no edit outlives its page');
    const watched = watch(page);
    const frame = await openInEditor(page, `${baseURL}${PATH}`);
    await markLoaded(frame);
    await typeOnceListening(page, frame);
    const edited: HomePage = { ...published<HomePage>(home, 'de'), title: 'Hallo Welt (edited before the visit)' };

    await send(page, { type: 'change', documentId: home.id, data: edited });
    await clearMessages(page);
    await frame.locator('[data-e2e="locale-de"]').first().click();
    await frame.waitForURL(url => /^\/de\/?$/.test(url.pathname));

    const main = frame.locator(`[data-ll-id="${edited._id}"]`).first();
    await expect(main).toContainText(edited.title ?? '');
    await expect.poll(async () => (await messagesOf(page, 'blocks')).at(-1)?.ids, 'the blocks reported').toContain(edited._id);
    expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
    expect(watched.errors, 'console errors').toEqual([]);
  });

  for (const type of ['save', 'publish', 'unpublish']) {
    test(`on ${type}, keeps, renders again or reloads the page, as its framework does`, async ({ page, baseURL }) => {
      const playground = currentPlayground();
      test.skip(playground.liveEditing === false, 'no live editing');
      const watched = watch(page);
      const frame = await openInEditor(page, `${baseURL}${PATH}`);
      await markLoaded(frame);
      if (playground.liveEditing === 'reload') await connected(page, frame);
      else await typeOnceListening(page, frame);
      const text = frame.locator('[data-e2e="text"]').first();

      await clearMessages(page);
      await send(page, { type, documentId: translated.id });

      const behaviour = playground.saveEvents ?? 'keep';
      if (behaviour === 'reload') {
        await expect.poll(() => wasReloaded(frame).catch(() => false), 'reloaded the page').toBe(true);
        await expect(text).toHaveText(fields.text);
        await expect
          .poll(async () => (await messages(page)).map(message => message.type).filter(kind => kind === 'unload' || kind === 'ping'))
          .toEqual(['unload', 'ping']);
        await connected(page, frame);
      } else if (behaviour === 'render') {
        await expect(text, 'what Localess serves').toHaveText(fields.text);
        expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      } else {
        await frame.waitForTimeout(IGNORED_EVENT_WAIT);
        await expect(text, 'what was edited').toHaveText('Text (typed)');
        expect(await wasReloaded(frame), 'reloaded the page').toBe(false);
      }
      expect(watched.errors, 'console errors').toEqual([]);
    });
  }
});
