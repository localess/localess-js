<script setup lang="ts">
import { type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';

import type { Card, Cardplain } from '#shared/models/localess';

/** Serves `card` and `cardplain`: shows the locale a nested block receives. */
const props = defineProps<LocalessSchemaProps<Card | Cardplain>>();
</script>

<template>
  <article v-bind="localessEditable(props.data)" class="rounded-lg border p-4">
    <h2 v-bind="localessEditableField<Card>('title')" data-e2e="card">{{ props.data.title }}</h2>
    <p data-e2e="card-locale">{{ props.locale }}</p>
  </article>
</template>
