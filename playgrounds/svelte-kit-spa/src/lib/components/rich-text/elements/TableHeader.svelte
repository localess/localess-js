<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children, align, colspan, rowspan }: LocalessSvelteRichTextComponentProps['tableHeader'] = $props();
</script>

<th data-override="tableHeader" {align} {colspan} {rowspan} scope="col" class="text-teal-600">{@render children?.()}</th>
