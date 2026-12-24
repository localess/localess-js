<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['code'] = $props();
</script>

<kbd data-override="code">{@render children()}</kbd>
