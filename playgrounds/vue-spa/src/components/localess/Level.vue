<script setup lang="ts">
import { LocalessComponent, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';
import { computed } from 'vue';

import type { Level1, Level2, Level3, Level4, Level5, Nestedpage } from '@/models/localess';

/** Serves `nestedpage` and `level1` to `level5`: its title, then its child, which this component serves too. */
const props = defineProps<LocalessSchemaProps<Nestedpage | Level1 | Level2 | Level3 | Level4 | Level5>>();
const child = computed(() => ('child' in props.data ? props.data.child : undefined));
</script>

<template>
  <section v-bind="localessEditable(props.data)" class="flex flex-col gap-2 border-l pl-4">
    <h2 v-bind="localessEditableField<Level1>('title')" data-e2e="level">{{ props.data.title }}</h2>
    <LocalessComponent v-if="child" :data="child" :links="props.links" :references="props.references" :assets="props.assets" :locale="props.locale" />
  </section>
</template>
