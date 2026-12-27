<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children }: LocalessSvelteRichTextComponentProps['paragraph'] = $props();
</script>

<p data-override="paragraph" class="leading-loose">{@render children?.()}</p>
