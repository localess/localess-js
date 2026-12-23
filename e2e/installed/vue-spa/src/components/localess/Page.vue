<script setup lang="ts">
import { type ContentData, type ContentRichText, localessEditableField, LocalessRichText, type LocalessSchemaProps } from '@localess/vue';

type Page = ContentData & { _schema: 'Page'; title?: string; content?: ContentRichText };

const props = defineProps<LocalessSchemaProps<Page>>();
</script>

<template>
  <main>
    <h1 v-bind="localessEditableField<Page>('title')">{{ props.data.title }}</h1>
    <LocalessRichText :content="props.data.content" />
  </main>
</template>
