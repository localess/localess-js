import { ORIGIN } from '../localess.mts';
import type { Fields } from '../mock-server/fixtures/schemas.mts';
import { heroAsset } from '../mock-server/fixtures/space.mts';
import { expect, test } from './fixtures.mts';

test.afterEach(({ editor }) => {
  expect(editor.errors, 'errors in the site').toEqual([]);
  expect(editor.leaks, 'requests with the Preview token').toEqual([]);
});

test('shows what is typed before it is saved, and selects the field clicked on the page', async ({ api, editor }) => {
  await editor.open();
  await expect(editor.shown('text')).toHaveText('Text (en)');

  await editor.field('Text').fill('Typed in the editor');
  await expect(editor.shown('text')).toHaveText('Typed in the editor');
  expect((await api.draft<Fields>(editor.space, editor.document.id)).text, 'the stored text').toBe('Text (en)');

  await editor.field('Text').blur();
  await editor.shown('textarea').click();
  await expect(editor.field('Textarea')).toBeFocused();
});

test('resolves a link and an image as they are picked', async ({ api, editor, page }) => {
  const alpha = editor.item('targets/alpha');
  const hero = await api.uploadAsset(editor.space, heroAsset);
  await editor.open();

  const link = editor.group('Link');
  await link.getByRole('button', { name: 'Change link type' }).click();
  await page.getByRole('menuitemradio', { name: 'Internal Reference' }).click();
  await link.getByRole('combobox').click();
  await page.getByRole('option', { name: `${alpha.name} | ${alpha.fullSlug}`, exact: true }).click();
  await expect(editor.shown('link')).toHaveAttribute('href', `/en/${alpha.fullSlug}`);
  await expect(editor.shown('link')).toHaveText('content');

  await page.getByRole('button', { name: 'Add Asset', exact: true }).click();
  const picker = editor.dialog('Assets');
  await picker.getByRole('row').filter({ hasText: 'hero.png' }).click();
  await picker.getByRole('button', { name: 'Add Selected Asset', exact: true }).click();
  const image = editor.shown('asset');
  await expect(image).toHaveAttribute('src', `${ORIGIN}/api/cdn/v1/spaces/${editor.space.id}/assets/${hero}`);
  await expect(image).toHaveAttribute('alt', heroAsset.metadata.alt ?? '');
  await expect(image).toHaveJSProperty('naturalWidth', heroAsset.metadata.width);
});

test('moves a block with the toolbar on the page, and shows a block the form adds', async ({ editor, page }) => {
  await editor.open();
  await expect(editor.cards).toContainText(['Block (en)', 'Block 1 (en)', 'Block 2 (en)']);

  await editor.cards.nth(1).click();
  const toolbar = editor.site.getByRole('toolbar', { name: 'Block actions' });
  await toolbar.getByRole('button', { name: 'Move down' }).click();
  await expect(editor.cards).toContainText(['Block (en)', 'Block 2 (en)', 'Block 1 (en)']);

  await page.getByRole('button', { name: 'Document root' }).click();
  await editor.group('Blocks').getByRole('button', { name: 'Add Schema at the end' }).click();
  await page.getByRole('menuitem', { name: 'Card' }).click();
  await expect(editor.cards, 'the cards, with the new one').toHaveCount(4);
  await expect(editor.cards.last(), 'the new card').toHaveAttribute('data-ll-hook', 'true');
  await editor.cards.last().click();
  await editor.field('Title').fill('Block 3 (added)');
  await expect(editor.cards.last(), 'the new card').toContainText('Block 3 (added)');
});

test('keeps showing a saved draft, also when the editor opens again', async ({ api, editor }) => {
  await editor.open();
  await editor.field('Text').fill('Saved in the editor');
  await editor.save();
  expect((await api.draft<Fields>(editor.space, editor.document.id)).text, 'the stored text').toBe('Saved in the editor');
  await expect(editor.shown('text'), 'after the save').toHaveText('Saved in the editor');

  await editor.open();
  await expect(editor.shown('text'), 'in the editor opened again').toHaveText('Saved in the editor');
});
