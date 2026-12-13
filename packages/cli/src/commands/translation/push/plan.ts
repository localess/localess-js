import { type Translations, TranslationUpdateType } from '../../../models';

/** Mirrors `TRANSLATION_VALUE_MAX_LENGTH` of Localess (`@localess/shared`): the longest value of one locale. */
export const TRANSLATION_VALUE_MAX_LENGTH = 10_000;
/** Mirrors the body limit of the Localess server (`bodyLimit` in `apps/server/src/app.factory.ts`). */
export const MAX_REQUEST_BYTES = 5 * 1024 * 1024;

/** Mirrors `isTranslationKey` of Localess (`@localess/shared`): the rule a created key must follow. */
const TRANSLATION_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_.-]*[a-zA-Z0-9]$/;
const TRANSLATION_KEY_MAX_LENGTH = 150;

/** Whether Localess accepts `key` for a new translation (existing keys are updated and deleted whatever their form). */
export function isTranslationKey(key: string): boolean {
  return key.length <= TRANSLATION_KEY_MAX_LENGTH && TRANSLATION_KEY_PATTERN.test(key);
}

/** Whether a parsed file is a JSON object (not an array, a string, a number or null). */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * A nested file as dotted keys, leaves kept as they are (not turned into text), so `findValueProblems` can name a
 * number, `null` or a list. An empty object leaves no key.
 */
export function flattenNested(input: Record<string, unknown>): Record<string, unknown> {
  // `Object.fromEntries` defines own properties, so a `__proto__` key stays a key (an assignment would set the prototype).
  return Object.fromEntries(leaves(input, ''));
}

function leaves(input: Record<string, unknown>, prefix: string): [string, unknown][] {
  return Object.entries(input).flatMap(([key, value]): [string, unknown][] => {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    return isPlainObject(value) ? leaves(value, fullKey) : [[fullKey, value]];
  });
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
 * - `delete-missing-key`: space keys absent from the file, in the space's order.
 * @param remote.keys every key of the space; `remote.values` this locale's stored values (needed for update-existing)
 */
export function planPush(type: TranslationUpdateType, file: Translations, remote: { keys: string[]; values?: Translations }): string[] {
  const existing = new Set(remote.keys);
  switch (type) {
    case TranslationUpdateType.ADD_MISSING:
      return Object.keys(file).filter(key => !existing.has(key));
    case TranslationUpdateType.UPDATE_EXISTING:
      return Object.keys(file).filter(key => existing.has(key) && remote.values?.[key] !== file[key]);
    case TranslationUpdateType.DELETE_MISSING_KEY:
      return remote.keys.filter(key => !Object.prototype.hasOwnProperty.call(file, key));
  }
}
