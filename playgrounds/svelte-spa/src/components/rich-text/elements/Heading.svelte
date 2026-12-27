<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children, level }: LocalessSvelteRichTextComponentProps['heading'] = $props();
</script>

<svelte:element this={`h${level}`} data-override="heading" class="text-teal-600">{@render children?.()}</svelte:element>
