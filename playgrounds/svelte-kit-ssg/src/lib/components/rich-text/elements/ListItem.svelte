<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['listItem'] = $props();
</script>

<li data-override="listItem" class="pl-2">{@render children?.()}</li>
