<script setup lang="ts">
import { LocalessApiError, LocalessDocument, type Content } from '@localess/vue';
import { ref, watch } from 'vue';
import { client } from './localess';

const props = defineProps<{ slug: string; locale: string }>();
const content = ref<Content>();
const failure = ref<'missing' | 'down'>();

watch(
  () => [props.slug, props.locale] as const,
  async ([slug, locale], _previous, onCleanup) => {
    let current = true;
    onCleanup(() => (current = false)); // a slow answer must not replace the page the visitor is on now
    try {
      const loaded = await client.getContentBySlug(slug, { locale, resolveLink: true });
      if (!current) return;
      content.value = loaded;
      failure.value = undefined;
    } catch (error) {
      if (current) failure.value = error instanceof LocalessApiError && error.status === 404 ? 'missing' : 'down';
    }
  },
  { immediate: true }
);
</script>

<template>
  <h1 v-if="failure === 'missing'">404</h1>
  <p v-else-if="failure" role="alert">The content could not be loaded. Try again later.</p>
  <LocalessDocument v-else-if="content" :document="content" />
</template>
