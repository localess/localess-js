import type { Translations } from '@localess/model';

export type TranslationDiffStatus = 'create' | 'update' | 'unchanged' | 'stale';

export interface TranslationDiffEntry {
  key: string;
  status: TranslationDiffStatus;
}

/**
 * Classify each translation key: create (local only), update (both, different value),
 * unchanged (both, equal), stale (remote only). Local keys keep their order; stale keys follow.
 */
export function diffTranslations(local: Translations, remote: Translations): TranslationDiffEntry[] {
  const entries: TranslationDiffEntry[] = Object.keys(local).map(key => {
    if (!Object.hasOwn(remote, key)) return { key, status: 'create' };
    return { key, status: local[key] === remote[key] ? 'unchanged' : 'update' };
  });
  for (const key of Object.keys(remote)) {
    if (!Object.hasOwn(local, key)) entries.push({ key, status: 'stale' });
  }
  return entries;
}
