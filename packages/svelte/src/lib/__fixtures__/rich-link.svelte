<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '../models/index.js';

  let { children, href, ...rest }: LocalessSvelteRichTextComponentProps['link'] = $props();
  let asked = $state(false);
</script>

<a {...rest} {href} data-asked={asked} onclick={event => { event.preventDefault(); asked = true; }}>{@render children()}</a>
