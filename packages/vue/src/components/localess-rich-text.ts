import { defineComponent, type PropType } from 'vue';

import {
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
  },
  setup(props) {
    return () => renderRichText(props.content, { components: props.components, attributes: props.attributes });
  },
});
