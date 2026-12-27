<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let {}: LocalessSvelteRichTextComponentProps['horizontalRule'] = $props();
</script>

<div data-override="horizontalRule" role="separator" class="text-center">* * *</div>
