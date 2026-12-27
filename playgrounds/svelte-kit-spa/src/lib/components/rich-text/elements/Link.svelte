<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children, href, target, rel }: LocalessSvelteRichTextComponentProps['link'] = $props();
</script>

<a data-override="link" {href} {target} {rel} class="font-semibold">{@render children()}</a>
