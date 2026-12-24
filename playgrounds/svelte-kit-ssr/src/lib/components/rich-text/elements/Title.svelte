<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['h1'] = $props();
</script>

<h1 data-override="h1" class="text-center">{@render children?.()}</h1>
