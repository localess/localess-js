<script setup lang="ts">
import type { ContentData, LocalessSchemaProps } from '@localess/vue';

type Page = ContentData & { _schema: 'Page'; title?: string };

const props = defineProps<LocalessSchemaProps<Page>>();
</script>

<template>
  <h1 v-bind="localessEditableField<Page>('title')">{{ props.data.title }}</h1>
</template>
