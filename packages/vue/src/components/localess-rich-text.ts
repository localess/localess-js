import { defineComponent, inject, type PropType } from 'vue';

import { LOCALESS_ASSETS_INJECTION_KEY } from '../plugin/localess-symbol.js';
import {
  type LocalessRichTextAssetLink,
  type LocalessRichTextInput,
  type LocalessVueRichTextAttributes,
  type LocalessVueRichTextComponents,
  renderRichText,
} from '../richtext.js';

/**
 * Renders a Localess rich text field.
 *
 * @example
 * ```vue
 * <LocalessRichText :content="data.body" />
 * ```
 */
export const LocalessRichText = defineComponent({
  name: 'LocalessRichText',
  props: {
    content: { type: [Object, Array] as PropType<LocalessRichTextInput>, default: undefined },
    components: { type: Object as PropType<LocalessVueRichTextComponents>, default: undefined },
    attributes: { type: Object as PropType<LocalessVueRichTextAttributes>, default: undefined },
    /** Builds the `src` of the images that show an asset, by default their address in the plugin's space. */
    assetLink: { type: Function as PropType<LocalessRichTextAssetLink>, default: undefined },
  },
  setup(props) {
    const assets = inject(LOCALESS_ASSETS_INJECTION_KEY, null);
    return () =>
      renderRichText(props.content, {
        components: props.components,
        attributes: props.attributes,
        assetLink: props.assetLink ?? assets?.assetLink,
      });
  },
});
