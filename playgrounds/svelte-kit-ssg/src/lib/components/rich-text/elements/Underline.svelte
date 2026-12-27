<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['underline'] = $props();
</script>

<ins data-override="underline">{@render children()}</ins>
