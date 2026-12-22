<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['italic'] = $props();
</script>

<i data-override="italic">{@render children()}</i>
