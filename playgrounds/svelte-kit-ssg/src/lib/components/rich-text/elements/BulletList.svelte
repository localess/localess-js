<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['bulletList'] = $props();
</script>

<ul data-override="bulletList" class="marker:text-teal-600">{@render children?.()}</ul>
