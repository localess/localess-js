<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '../models/index.js';

  let { children, text }: LocalessSvelteRichTextComponentProps['h1'] = $props();
</script>

<h1 id={text}>{@render children?.()}</h1>
