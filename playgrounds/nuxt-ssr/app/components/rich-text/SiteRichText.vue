<script setup lang="ts">
import {
  LocalessRichText,
  type LocalessRichTextInput,
  type LocalessVueRichTextAttributes,
  type LocalessVueRichTextComponents,
} from '@localess/vue';

import { headingId } from '#shared/utils/rich-text';

import CodeBlock from './CodeBlock.vue';
import RichTextLink from './RichTextLink.vue';

/** Rich text as this site shows it, from a rich text field or parsed markdown: one place for its overrides. */
defineProps<{ content?: LocalessRichTextInput }>();

/** What renders with a component of this app, instead of the default element. */
const components: LocalessVueRichTextComponents = {
  link: RichTextLink,
  codeBlock: CodeBlock,
};

/** What keeps the default element, with attributes added. */
const attributes: LocalessVueRichTextAttributes = {
  heading: ({ text }) => ({ id: headingId(text) }),
  h1: { class: 'text-teal-600 dark:text-teal-400' },
  blockquote: { class: 'border-teal-500' },
};
</script>

<template>
  <LocalessRichText :content="content" :components="components" :attributes="attributes" />
</template>
