<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['blockquote'] = $props();
</script>

<aside data-override="blockquote" class="border-l-4 border-teal-500 pl-4">{@render children?.()}</aside>
