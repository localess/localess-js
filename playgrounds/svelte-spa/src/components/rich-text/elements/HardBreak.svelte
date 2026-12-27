<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let {}: LocalessSvelteRichTextComponentProps['hardBreak'] = $props();
</script>

<br data-override="hardBreak" />
