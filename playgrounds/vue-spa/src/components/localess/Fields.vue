<script setup lang="ts">
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';
import {
  findAsset,
  findLink,
  findReference,
  LocalessComponent,
  LocalessRichText,
  type LocalessSchemaProps,
  localessEditable,
  localessEditableField,
  useLocalessAssets,
} from '@localess/vue';
import { computed } from 'vue';

import type { Fieldsi18n, Fieldsplain, Target } from '@/models/localess';

import AppLink from '@/components/AppLink.vue';
import SiteRichText from '@/components/rich-text/SiteRichText.vue';
import { localeHref } from '@/utils/route';

/** Serves `fieldsplain` and `fieldsi18n`: one field of every kind. */
const props = defineProps<LocalessSchemaProps<Fieldsplain | Fieldsi18n>>();
const assetLinks = useLocalessAssets();
const title = (uri: Parameters<typeof findReference>[1]) => findReference<Target>(props.references, uri)?.data?.title ?? 'none';
const asset = computed(() => findAsset(props.assets, props.data.asset));
const markdown = computed(() => parseMarkdownToRichText(props.data.markdown).doc);
</script>

<template>
  <main v-bind="localessEditable(props.data)" class="flex flex-col gap-2">
    <h1 v-bind="localessEditableField<Fieldsplain>('text')" data-e2e="text">{{ props.data.text }}</h1>
    <p v-bind="localessEditableField<Fieldsplain>('textarea')" data-e2e="textarea" class="whitespace-pre-line">{{ props.data.textarea }}</p>
    <div v-if="props.data.richtext" v-bind="localessEditableField<Fieldsplain>('richtext')" class="prose dark:prose-invert">
      <LocalessRichText :content="props.data.richtext" />
    </div>
    <div data-e2e="markdown" class="prose dark:prose-invert">
      <LocalessRichText :content="markdown" />
    </div>
    <div data-e2e="custom-richtext" class="prose dark:prose-invert">
      <SiteRichText :content="props.data.richtext" />
    </div>
    <div data-e2e="custom-markdown" class="prose dark:prose-invert">
      <SiteRichText :content="markdown" />
    </div>
    <p data-e2e="number">{{ props.data.number }}</p>
    <p data-e2e="color" :style="{ color: props.data.color }">{{ props.data.color }}</p>
    <time data-e2e="date" :datetime="props.data.date">{{ props.data.date }}</time>
    <time data-e2e="datetime" :datetime="props.data.datetime">{{ props.data.datetime }}</time>
    <p data-e2e="boolean">{{ String(props.data.boolean) }}</p>
    <p data-e2e="option">{{ props.data.option }}</p>
    <p data-e2e="options">{{ props.data.options?.join(', ') }}</p>
    <AppLink data-e2e="link" :to="localeHref(findLink(props.links, props.data.link), props.data.link, props.locale)" :target="props.data.link?.target">{{ props.data.link?.type }}</AppLink>
    <p data-e2e="reference">{{ title(props.data.reference) }}</p>
    <ul>
      <li v-for="(item, index) in props.data.references" :key="index" data-e2e="references">{{ title(item) }}</li>
    </ul>
    <figure v-if="props.data.asset">
      <img data-e2e="asset" :src="assetLinks.assetLink(props.data.asset)" :alt="asset?.alt ?? ''" :width="asset?.width" :height="asset?.height" />
      <figcaption data-e2e="asset-name">{{ asset?.name ?? 'none' }}</figcaption>
    </figure>
    <ul>
      <li v-for="(item, index) in props.data.assets" :key="index" data-e2e="assets">{{ findAsset(props.assets, item)?.name ?? 'none' }}</li>
    </ul>
    <p data-e2e="locale">{{ props.locale }}</p>
    <LocalessComponent v-if="props.data.block" :data="props.data.block" :links="props.links" :references="props.references" :assets="props.assets" :locale="props.locale" />
    <LocalessComponent
      v-for="block in props.data.blocks"
      :key="block._id"
      :data="block"
      :links="props.links"
      :references="props.references"
      :assets="props.assets"
      :locale="props.locale"
    />
  </main>
</template>
