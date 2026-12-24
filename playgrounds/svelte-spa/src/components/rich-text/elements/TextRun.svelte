<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  import { markClasses } from '../../../utils/rich-text';

  /** Replaces `text`, which stands for its marks too: the components and attributes of `bold`, `link`… no longer apply. */
  let { text, marks }: LocalessSvelteRichTextComponentProps['text'] = $props();
</script>

<span data-override="text" class={markClasses(marks)}>{text}</span>
