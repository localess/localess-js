<script setup lang="ts">
// For a block whose schema has no component here, such as one added in Localess after this site was built.
import { type LocalessSchemaProps, localessEditable } from '@localess/vue';

const props = defineProps<LocalessSchemaProps>();
</script>

<template>
  <div v-bind="localessEditable(props.data)" data-e2e="fallback" class="rounded-lg border border-dashed p-4">
    <b>{{ props.data._schema }}</b> is not part of this site yet.
  </div>
</template>
