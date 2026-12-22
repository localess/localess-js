<script setup lang="ts">
import { type Content, LocalessApiError, LocalessDocument, useLocaless } from '@localess/vue';
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import type { LocalessContentData } from '@/models/localess';
import { resolveLocaleAndSlug } from '@/utils/route';

type State =
  | { kind: 'loading' }
  | { kind: 'content'; content: Content<LocalessContentData> }
  | { kind: 'not-found'; message: string }
  | { kind: 'error'; message: string };

const route = useRoute();
const client = useLocaless();
const state = ref<State>({ kind: 'loading' });
let current = 0;

async function load(path: string): Promise<State> {
  const { locale, slug } = resolveLocaleAndSlug(path);
  if (!locale) return { kind: 'not-found', message: `No page at "${path}": every page is under a locale.` };
  try {
    const content = await client.getContentBySlug<LocalessContentData>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
    return { kind: 'content', content };
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      return { kind: 'not-found', message: `Content not found for slug "${slug}".` };
    }
    // Anything else means Localess could not serve the page right now: an outage, a network error, a token problem.
    return { kind: 'error', message: error instanceof Error ? error.message : String(error) };
  }
}

watch(
  () => route.path,
  async path => {
    const request = ++current;
    state.value = { kind: 'loading' };
    const next = await load(path);
    // A later navigation started while this one was reading: its page wins.
    if (request === current) state.value = next;
  },
  { immediate: true }
);
</script>

<template>
  <LocalessDocument v-if="state.kind === 'content'" :document="state.content" />
  <section v-else-if="state.kind === 'not-found'" data-e2e="not-found" class="text-center">
    <h1>404</h1>
    <p>{{ state.message }}</p>
  </section>
  <section v-else-if="state.kind === 'error'" data-e2e="error" role="alert" class="text-center">
    <h1>Error</h1>
    <p>The content could not be loaded. Try again later.</p>
  </section>
</template>
