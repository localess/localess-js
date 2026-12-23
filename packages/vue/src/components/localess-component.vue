<script setup lang="ts">
import { computed } from 'vue';

import { getComponent, getFallbackComponent } from '../client.js';
import { LocalessComponentProps } from '../models/index.js';
import { localessEditable } from '../utils/index.js';
import { missingComponent } from './missing-component.js';

defineOptions({ name: 'LocalessComponent' });

const props = defineProps<LocalessComponentProps>();

const resolved = computed(() => getComponent(props.data._schema));
const fallback = computed(() => getFallbackComponent());
const missing = computed(() => (resolved.value || fallback.value || fallback.value === false ? undefined : missingComponent(props.data._schema)));
</script>

<template>
  <component :is="resolved" v-if="resolved" :data="data" :assets="assets" :links="links" :references="references" :locale="locale" v-bind="localessEditable(data)" />
  <component :is="fallback" v-else-if="fallback" :data="data" :assets="assets" :links="links" :references="references" :locale="locale" v-bind="localessEditable(data)" />
  <p v-else-if="missing" v-bind="localessEditable(data)">No component for schema <b>{{ missing.schema }}</b>. Add a <b>{{ missing.typeName }}</b> component to <code>componentsDir</code>, or register one for <b>{{ missing.schema }}</b> in <code>components</code>.</p>
</template>
