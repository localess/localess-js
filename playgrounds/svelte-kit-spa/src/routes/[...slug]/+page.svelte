<script lang="ts">
  import { getLocaless, LocalessApiError, LocalessDocument } from '@localess/svelte';

  import type { LocalessContentData } from '../../shared/models/localess';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();

  // The client defineLocaless() created in +layout.svelte, with its public token.
  const client = getLocaless();
  const content = $derived(
    client.getContentBySlug<LocalessContentData>(data.slug, { locale: data.locale, resolveLink: true, resolveReference: true, resolveAsset: true })
  );
</script>

{#await content then document}
  <LocalessDocument {document} />
{:catch err}
  {#if err instanceof LocalessApiError && err.status === 404}
    <section data-e2e="not-found" class="text-center">
      <h1>404</h1>
      <p>Content not found for slug "{data.slug}".</p>
    </section>
  {:else}
    <!-- Anything else means Localess could not serve the page right now: an outage, a network error, a token problem. -->
    <section data-e2e="error" role="alert" class="text-center">
      <h1>Error</h1>
      <p>The content could not be loaded. Try again later.</p>
    </section>
  {/if}
{/await}
