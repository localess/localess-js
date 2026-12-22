<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  /** A `codeBlock` with its language as a caption. A syntax highlighter would take `text`, the code as one string. */
  let { language, children }: LocalessSvelteRichTextComponentProps['codeBlock'] = $props();
</script>

<figure>
  {#if language}
    <figcaption data-e2e="code-language">{language}</figcaption>
  {/if}
  <pre><code>{@render children?.()}</code></pre>
</figure>
