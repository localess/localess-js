import { computed, type ComputedRef, type MaybeRefOrGetter, toValue, type VNodeChild } from 'vue';

import {
  type LocalessRichTextHtmlOptions,
  type LocalessRichTextInput,
  type LocalessVueRichTextOptions,
  renderRichText,
  renderRichTextToHtml,
} from '../richtext.js';

/**
 * Reactive rich text → VNodes. Re-renders when the doc (or a ref/getter it
 * derives from) changes — Visual Editor live-sync safe.
 */
export function useLocalessRichText(
  doc: MaybeRefOrGetter<LocalessRichTextInput>,
  options: LocalessVueRichTextOptions = {}
): ComputedRef<VNodeChild> {
  return computed(() => renderRichText(toValue(doc), options));
}

/** Reactive rich text → HTML string, for `v-html` bindings. */
export function useLocalessRichTextHtml(
  doc: MaybeRefOrGetter<LocalessRichTextInput>,
  options: LocalessRichTextHtmlOptions = {}
): ComputedRef<string> {
  return computed(() => renderRichTextToHtml(toValue(doc), options));
}
