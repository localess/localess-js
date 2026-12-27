<script setup lang="ts">
import { type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';

import type { TeaserCard } from '#shared/models/localess';

const props = defineProps<LocalessSchemaProps<TeaserCard>>();
</script>

<template>
  <article v-bind="localessEditable(props.data)" class="w-full max-w-md rounded-lg border p-4">
    <h2 v-bind="localessEditableField<TeaserCard>('title')" class="font-semibold">{{ props.data.title }}</h2>
    <p v-bind="localessEditableField<TeaserCard>('text')">{{ props.data.text }}</p>
  </article>
</template>
