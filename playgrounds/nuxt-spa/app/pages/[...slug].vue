<script setup lang="ts">
import { LocalessApiError, LocalessDocument } from '@localess/vue';

import type { LocalessContentData } from '#shared/models/localess';
import { resolveLocaleAndSlug } from '#shared/utils/route';

const route = useRoute();
const { locale, slug } = resolveLocaleAndSlug(route.path);
const client = useBrowserClient();

/** The document at this URL, or `null` for a missing page. The previous page stays until it is there. */
const { data: content, error } = await useAsyncData(`content-${route.path}`, async () => {
  if (!locale) return null; // Every page is under a locale.
  try {
    return await client.getContentBySlug<LocalessContentData>(slug, {
      locale,
      resolveLink: true,
      resolveReference: true,
      resolveAsset: true,
    });
  } catch (reason) {
    if (reason instanceof LocalessApiError && reason.status === 404) return null;
    throw reason;
  }
});
</script>

<template>
  <LocalessDocument v-if="content" :document="content" />
  <!-- Localess could not serve the page right now: an outage, a network error, a token problem. -->
  <section v-else-if="error" data-e2e="error" role="alert" class="text-center">
    <h1>Error</h1>
    <p>The content could not be loaded. Try again later.</p>
  </section>
  <section v-else data-e2e="not-found" class="text-center">
    <h1>404</h1>
    <p>There is no page here.</p>
  </section>
</template>
