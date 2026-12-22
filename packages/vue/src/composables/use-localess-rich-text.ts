import { computed, type ComputedRef, hasInjectionContext, inject, type MaybeRefOrGetter, toValue, type VNodeChild } from 'vue';

import { LOCALESS_ASSETS_INJECTION_KEY } from '../plugin/localess-symbol.js';
import {
  type LocalessRichTextHtmlOptions,
  type LocalessRichTextInput,
  type LocalessVueRichTextOptions,
  renderRichText,
  renderRichTextToHtml,
} from '../richtext.js';

/**
 * Reactive rich text → VNodes. Re-renders when the doc (or a ref/getter it
 * derives from) changes — Visual Editor live-sync safe. Images that show an asset get their address in the
 * plugin's space, unless `options.assetLink` builds it.
 */
export function useLocalessRichText(
  doc: MaybeRefOrGetter<LocalessRichTextInput>,
  options: LocalessVueRichTextOptions = {}
): ComputedRef<VNodeChild> {
  const assetLink = pluginAssetLink();
  return computed(() => renderRichText(toValue(doc), { ...options, assetLink: options.assetLink ?? assetLink }));
}

/** Reactive rich text → HTML string, for `v-html` bindings. Images as in {@link useLocalessRichText}. */
export function useLocalessRichTextHtml(
  doc: MaybeRefOrGetter<LocalessRichTextInput>,
  options: LocalessRichTextHtmlOptions = {}
): ComputedRef<string> {
  const assetLink = pluginAssetLink();
  return computed(() => renderRichTextToHtml(toValue(doc), { ...options, assetLink: options.assetLink ?? assetLink }));
}

function pluginAssetLink(): LocalessRichTextHtmlOptions['assetLink'] {
  return hasInjectionContext() ? inject(LOCALESS_ASSETS_INJECTION_KEY, null)?.assetLink : undefined;
}
