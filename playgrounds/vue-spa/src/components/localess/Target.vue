<script setup lang="ts">
import { findReference, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';
import { computed } from 'vue';

import type { Target, Targetref } from '@/models/localess';

/** Serves `target` and `targetref`: its title, and the title of the document a `targetref` references. */
const props = defineProps<LocalessSchemaProps<Target | Targetref>>();
const referenced = computed(() =>
  'reference' in props.data ? (findReference<Target>(props.references, props.data.reference)?.data?.title ?? 'none') : undefined
);
</script>

<template>
  <main v-bind="localessEditable(props.data)" class="flex flex-col gap-2">
    <h1 v-bind="localessEditableField<Target>('title')" data-e2e="target">{{ props.data.title }}</h1>
    <p v-if="referenced" data-e2e="target-reference">{{ referenced }}</p>
  </main>
</template>
