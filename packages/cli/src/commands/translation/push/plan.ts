import type { Translations } from '@localess/model';

import { TranslationUpdateType } from '../../../models';

/** Mirrors `TRANSLATION_VALUE_MAX_LENGTH` of Localess (`@localess/shared`): the longest value of one locale. */
export const TRANSLATION_VALUE_MAX_LENGTH = 10_000;
/** Mirrors the body limit of the Localess server (`bodyLimit` in `apps/server/src/app.factory.ts`). */
export const MAX_REQUEST_BYTES = 5 * 1024 * 1024;
/** Mirrors `REQUEST_MAX_VALUES` of Localess (`@localess/shared`), a limit since 5.3.0: every text, list and object of a body counts as one. */
export const MAX_REQUEST_VALUES = 100_000;
/** The most keys one push can send: its body is an object holding one object or list of them, which count too. */
export const MAX_REQUEST_KEYS = MAX_REQUEST_VALUES - 2;

/** Mirrors `isTranslationKey` of Localess (`@localess/shared`): the rule a created key must follow. */
const TRANSLATION_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/;
const TRANSLATION_KEY_MAX_LENGTH = 150;

/** Whether Localess accepts `key` for a new translation (existing keys are updated and deleted whatever their form). */
export function isTranslationKey(key: string): boolean {
  return key.length <= TRANSLATION_KEY_MAX_LENGTH && TRANSLATION_KEY_PATTERN.test(key);
}

/**
 * The keys of a file whose value Localess would refuse: empty or not a string. In file order.
 * Localess stores no empty value, and there is no action that clears one.
 */
export function findValueProblems(file: Record<string, unknown>): string[] {
  return Object.keys(file).filter(key => typeof file[key] !== 'string' || file[key] === '');
}

/** The keys of a file whose value is longer than Localess takes, in file order. */
export function findLongValues(file: Translations): string[] {
  return Object.keys(file).filter(key => file[key].length > TRANSLATION_VALUE_MAX_LENGTH);
}

/** The size of a request body as sent (UTF-8 JSON). */
export function requestBytes(body: unknown): number {
  return Buffer.byteLength(JSON.stringify(body), 'utf8');
}

/**
 * The keys a push of `type` sends, from the file and what Localess stores:
 * - `add-missing`: file keys the space lacks, in file order;
 * - `update-existing`: file keys the space has whose stored value differs or is missing, in file order;
 * - `delete-missing-key`: space keys absent from the file that have a stored value in this locale, in the space's order.
 *   A key with no value here is never in a pulled file of this locale, so its absence says nothing (see `keysWithoutValue`).
 * @param remote.keys every key of the space; `remote.values` this locale's stored values (needed for update-existing and
 *   delete-missing-key, which plans nothing without them)
 */
export function planPush(type: TranslationUpdateType, file: Translations, remote: { keys: string[]; values?: Translations }): string[] {
  const existing = new Set(remote.keys);
  switch (type) {
    case TranslationUpdateType.ADD_MISSING:
      return Object.keys(file).filter(key => !existing.has(key));
    case TranslationUpdateType.UPDATE_EXISTING:
      return Object.keys(file).filter(key => existing.has(key) && remote.values?.[key] !== file[key]);
    case TranslationUpdateType.DELETE_MISSING_KEY:
      return remote.keys.filter(key => !Object.hasOwn(file, key) && Object.hasOwn(remote.values ?? {}, key));
  }
}

/**
 * The `keys` that are the parent of a file key (`button` of `button.save`), in their order. A nested file can't hold
 * a parent's own value beside its children, so `pull -f nested` drops it: its absence from a nested file says nothing.
 */
export function parentKeys(keys: string[], file: Translations): string[] {
  const parents = new Set<string>();
  for (const key of Object.keys(file)) {
    for (let dot = key.indexOf('.'); dot !== -1; dot = key.indexOf('.', dot + 1)) parents.add(key.slice(0, dot));
  }
  return keys.filter(key => parents.has(key));
}

/**
 * Space keys absent from the file with no stored value in this locale, in the space's order: what delete-missing-key
 * leaves alone, since `pull` leaves them out of this locale's file while other locales may hold their values.
 */
export function keysWithoutValue(file: Translations, remote: { keys: string[]; values: Translations }): string[] {
  return remote.keys.filter(key => !Object.hasOwn(file, key) && !Object.hasOwn(remote.values, key));
}
