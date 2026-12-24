<script setup lang="ts">
import { type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';

import type { Chart } from '#shared/models/localess';

const props = defineProps<LocalessSchemaProps<Chart>>();
</script>

<template>
  <figure v-bind="localessEditable(props.data)" data-chart class="w-full max-w-md rounded-lg border p-4">
    <figcaption v-bind="localessEditableField<Chart>('title')">{{ props.data.title }}</figcaption>
  </figure>
</template>
