<script lang="ts">
  import { defineLocaless } from '@localess/svelte';
  import { LOCALESS_ORIGIN, LOCALESS_SPACE_ID } from '$app/env/public';
  import type { Snippet } from 'svelte';
  import Page from '#lib/components/localess/Page.svelte';

  let { children }: { children: Snippet } = $props();

  defineLocaless({ origin: LOCALESS_ORIGIN, spaceId: LOCALESS_SPACE_ID, components: { Page }, fallbackComponent: false });
</script>

{@render children()}
