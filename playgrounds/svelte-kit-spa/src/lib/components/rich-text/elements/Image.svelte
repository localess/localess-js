<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { src, alt, title }: LocalessSvelteRichTextComponentProps['image'] = $props();
</script>

<img data-override="image" {src} {alt} {title} loading="lazy" class="rounded" />
