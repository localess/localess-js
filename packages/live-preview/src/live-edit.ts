import type { Assets, Content, ContentData, Links, References } from '@localess/model';

/** What an `input` or `change` event says about its document. */
export interface LiveEdit {
  /** The whole edited data of the document, unsaved. */
  data: any;
  /**
   * What the links in `data` point to, by id, as a draft fetch with `resolveLink` answers it. Absent when the editor could
   * not read it, as `references` and `assets` are then.
   */
  links?: Links;
  /** What the references in `data` point to, by id, as a draft fetch with `resolveReference` answers it. */
  references?: References;
  /** The assets `data` uses, by id, as a draft fetch with `resolveAsset` answers it. */
  assets?: Assets;
}

/**
 * Returns `document` as the Visual Editor shows it after `edit`: its data replaced, and its `links`, `references` and
 * `assets` with it, so what an author just picked resolves before the document is saved. Neither argument is changed.
 *
 * Each map is replaced only when `document` has it, that is when its fetch asked for it (`resolveLink`,
 * `resolveReference`, `resolveAsset`): a page that forgot to ask looks the same in the editor as it does to visitors. An
 * edit without the maps keeps those of `document`, so apply each edit to the result of the one before.
 *
 * @example
 * ```ts
 * let current = content;
 * sync.onDocument(content.id, (_data, event) => {
 *   current = applyLiveEdit(current, event);
 *   render(current);
 * });
 * ```
 */
export function applyLiveEdit<T extends ContentData = ContentData>(document: Content<T>, edit: LiveEdit): Content<T> {
  const edited: Content<T> = { ...document, data: edit.data };
  if (document.links && edit.links) edited.links = edit.links;
  if (document.references && edit.references) edited.references = edit.references;
  if (document.assets && edit.assets) edited.assets = edit.assets;
  return edited;
}
