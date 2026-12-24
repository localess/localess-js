<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['strike'] = $props();
</script>

<del data-override="strike">{@render children()}</del>
