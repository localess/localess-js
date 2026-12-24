<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children, align, colspan, rowspan }: LocalessSvelteRichTextComponentProps['tableCell'] = $props();
</script>

<td data-override="tableCell" {align} {colspan} {rowspan} class="py-1">{@render children?.()}</td>
