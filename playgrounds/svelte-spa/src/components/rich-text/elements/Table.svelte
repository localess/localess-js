<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['table'] = $props();
</script>

<table data-override="table" class="w-full text-left">{@render children?.()}</table>
