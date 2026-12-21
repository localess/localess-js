<script setup lang="ts">
import {
  findAsset,
  findLink,
  findReference,
  LocalessComponent,
  type LocalessSchemaProps,
  localessEditable,
  useLocalessAssets,
} from '@localess/vue';
import { computed } from 'vue';

import type { Edgecases, Target, Targetref } from '@/models/localess';

import AppLink from '@/components/AppLink.vue';
import { localeHref } from '@/utils/route';

/** Serves `edgecases`: what each link, reference and asset field resolves to, `none` when it resolves to nothing. */
const props = defineProps<LocalessSchemaProps<Edgecases>>();

const LINKS = ['emptyLink', 'emptyContentLink', 'folderLink', 'unpublishedLink', 'deletedLink'] as const;
const REFERENCES = ['emptyReference', 'unpublishedReference', 'deletedReference', 'nestedReference'] as const;
const ASSETS = ['emptyAsset', 'deletedAsset'] as const;

const assetLinks = useLocalessAssets();
const nested = computed(() => findReference<Targetref>(props.references, props.data.nestedReference));
const title = (key: (typeof REFERENCES)[number]) => findReference<Target>(props.references, props.data[key])?.data?.title ?? 'none';
const name = (key: (typeof ASSETS)[number]) => findAsset(props.assets, props.data[key])?.name ?? 'none';
</script>

<template>
  <main v-bind="localessEditable(props.data)" class="flex flex-col gap-2">
    <h1>{{ props.data.title }}</h1>
    <ul>
      <li v-for="key in LINKS" :key="key">
        <AppLink :data-e2e="key" :to="localeHref(findLink(props.links, props.data[key]), props.data[key], props.locale)">{{ key }}</AppLink>
      </li>
    </ul>
    <ul>
      <li v-for="key in REFERENCES" :key="key" :data-e2e="key">{{ title(key) }}</li>
    </ul>
    <ul>
      <li v-for="key in ASSETS" :key="key" :data-e2e="key" :data-url="assetLinks.assetLink(props.data[key])">{{ name(key) }}</li>
    </ul>
    <LocalessComponent
      v-if="nested?.data"
      :data="nested.data"
      :links="props.links"
      :references="props.references"
      :assets="props.assets"
      :locale="props.locale"
    />
  </main>
</template>
