<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  let { children, language }: LocalessSvelteRichTextComponentProps['codeBlock'] = $props();
</script>

<pre data-override="codeBlock" data-language={language}><code>{@render children?.()}</code></pre>
