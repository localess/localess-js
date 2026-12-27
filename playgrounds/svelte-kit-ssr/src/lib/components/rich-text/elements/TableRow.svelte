<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['tableRow'] = $props();
</script>

<tr data-override="tableRow" class="border-b border-teal-500">{@render children?.()}</tr>
