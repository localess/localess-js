<script setup lang="ts">
import type { Content, ContentData } from '@localess/vue';

const { data: content, error } = await useFetch<Content<ContentData>>('/api/content');
if (error.value) {
  throw createError({ statusCode: error.value.statusCode ?? 500, fatal: true });
}
</script>

<template>
  <LocalessDocument v-if="content" :document="content" />
</template>
