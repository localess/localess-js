<script setup lang="ts">
import { type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';

import type { RichText } from '#shared/models/localess';

const props = defineProps<LocalessSchemaProps<RichText>>();
</script>

<template>
  <div v-bind="localessEditable(props.data)" data-rich-text-block class="w-full max-w-md rounded-lg border p-4">
    <p v-bind="localessEditableField<RichText>('text')">{{ props.data.text }}</p>
  </div>
</template>
