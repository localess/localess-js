import { defineComponent, type PropType } from 'vue';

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
    /** Builds the `src` of the images that show an asset, by default `resolveAsset`. */
    assetLink: { type: Function as PropType<LocalessRichTextAssetLink>, default: undefined },
  },
  setup(props) {
    return () =>
      renderRichText(props.content, {
        components: props.components,
        attributes: props.attributes,
        assetLink: props.assetLink,
      });
  },
});
