<script lang="ts">
  import { LocalessApiError, LocalessDocument } from '@localess/svelte';

  import { client } from '../localess';
  import type { LocalessContentData } from '../models/localess';

  let { locale, slug }: { locale: string; slug: string } = $props();

  // Reads again when the locale or the slug changes. {#await} shows the answer of the last read only.
  const content = $derived(
    client.getContentBySlug<LocalessContentData>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true })
  );
</script>

{#await content then document}
  <LocalessDocument {document} />
{:catch err}
  {#if err instanceof LocalessApiError && err.status === 404}
    <section data-e2e="not-found" class="text-center">
      <h1>404</h1>
      <p>Content not found for slug "{slug}".</p>
    </section>
  {:else}
    <!-- Anything else means Localess could not serve the page right now: an outage, a network error, a token problem. -->
    <section data-e2e="error" role="alert" class="text-center">
      <h1>Error</h1>
      <p>The content could not be loaded. Try again later.</p>
    </section>
  {/if}
{/await}
