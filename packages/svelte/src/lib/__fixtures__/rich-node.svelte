<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children, ...props }: { children?: Snippet; [prop: string]: unknown } = $props();
</script>

<div data-props={JSON.stringify(props)}>{@render children?.()}</div>
