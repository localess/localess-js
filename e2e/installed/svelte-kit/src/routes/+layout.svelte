<script lang="ts">
  import 'virtual:localess';

  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

{@render children()}
