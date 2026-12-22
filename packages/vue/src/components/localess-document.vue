<script setup lang="ts">
import { onMounted, onScopeDispose, shallowRef, watch, watchEffect } from 'vue';

import { localessSyncOnDocument } from '../client.js';
import { LocalessDocumentProps } from '../models/index.js';
import { applyLiveEdit } from '../utils/index.js';
import LocalessComponent from './localess-component.vue';

defineOptions({ name: 'LocalessDocument' });

const props = defineProps<LocalessDocumentProps>();

const content = shallowRef(props.document);

// Re-syncs whenever the `document` prop itself changes — e.g. client-side navigation to a new
// slug in Nuxt reuses this component instance and just updates its props, so without this the
// previously rendered content would stick even though `document` now points elsewhere.
watch(
  () => props.document,
  doc => {
    content.value = doc;
  }
);

let unsubscribe: (() => void) | undefined;
// Only this document's edits apply; the page may render several documents.
function subscribe(documentId: string) {
  unsubscribe?.();
  unsubscribe = localessSyncOnDocument(documentId, (_data, event) => {
    content.value = applyLiveEdit(content.value, event);
  });
}
onMounted(() => subscribe(props.document.id));
watch(
  () => props.document.id,
  documentId => subscribe(documentId)
);
onScopeDispose(() => unsubscribe?.());

watchEffect(() => {
  if (!content.value.data) {
    console.error('LocalessDocument property document.data is not provided.');
  }
});
</script>

<template>
  <LocalessComponent v-if="content.data" :data="content.data" :assets="content.assets" :links="content.links" :references="content.references" :locale="content.locale" />
  <p v-else>LocalessDocument property <b>document.data</b> is not provided.</p>
</template>
