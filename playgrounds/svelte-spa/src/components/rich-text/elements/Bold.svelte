<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['bold'] = $props();
</script>

<b data-override="bold">{@render children()}</b>
