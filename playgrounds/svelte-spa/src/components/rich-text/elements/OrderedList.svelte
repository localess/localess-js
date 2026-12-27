<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children, start }: LocalessSvelteRichTextComponentProps['orderedList'] = $props();
</script>

<ol data-override="orderedList" {start} class="list-[upper-roman]">{@render children?.()}</ol>
