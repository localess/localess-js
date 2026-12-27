<script setup lang="ts">
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';
import { LocalessRichText, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/vue';
import { computed } from 'vue';

import type { RichTextPage } from '@/models/localess';

import SiteRichText from '@/components/rich-text/SiteRichText.vue';
import { VARIANTS } from '@/utils/rich-text-variants';

/** Serves `rich-text-page`: a rich text and a markdown field, with the default elements and with every way to change them. */
const props = defineProps<LocalessSchemaProps<RichTextPage>>();
const markdown = computed(() => parseMarkdownToRichText(props.data.markdown).doc);

const PROSE = 'prose min-w-0 max-w-none dark:prose-invert **:data-override:outline-1 **:data-override:outline-teal-500/40';
</script>

<template>
  <main v-bind="localessEditable(props.data)" class="flex flex-col gap-12">
    <section v-for="{ name, title, components, attributes } in VARIANTS" :key="name">
      <h2 data-e2e="variant" class="mb-4 text-2xl font-semibold">{{ title }}</h2>
      <div class="grid gap-8 md:grid-cols-2">
        <div v-bind="localessEditableField<RichTextPage>('richtext')" :data-e2e="`${name}-richtext`" :class="PROSE">
          <LocalessRichText :content="props.data.richtext" :components="components" :attributes="attributes" />
        </div>
        <div v-bind="localessEditableField<RichTextPage>('markdown')" :data-e2e="`${name}-markdown`" :class="PROSE">
          <LocalessRichText :content="markdown" :components="components" :attributes="attributes" />
        </div>
      </div>
    </section>
    <section>
      <h2 data-e2e="variant" class="mb-4 text-2xl font-semibold">This site's overrides</h2>
      <div class="grid gap-8 md:grid-cols-2">
        <div v-bind="localessEditableField<RichTextPage>('richtext')" data-e2e="site-richtext" :class="PROSE">
          <SiteRichText :content="props.data.richtext" />
        </div>
        <div v-bind="localessEditableField<RichTextPage>('markdown')" data-e2e="site-markdown" :class="PROSE">
          <SiteRichText :content="markdown" />
        </div>
      </div>
    </section>
  </main>
</template>
