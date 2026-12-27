<script setup lang="ts">
import { type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';

import type { ClientNote } from '#shared/models/localess';

const props = defineProps<LocalessSchemaProps<ClientNote>>();
</script>

<template>
  <aside v-bind="localessEditable(props.data)" data-client-note class="w-full max-w-md rounded-lg border border-dashed p-4">
    <p v-bind="localessEditableField<ClientNote>('text')">{{ props.data.text }}</p>
  </aside>
</template>
