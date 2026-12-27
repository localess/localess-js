<script lang="ts">
  import {
    LocalessRichText,
    type LocalessRichTextInput,
    type LocalessSvelteRichTextAttributes,
    type LocalessSvelteRichTextComponents,
  } from '@localess/svelte';

  import { headingId } from '../../utils/rich-text';

  import CodeBlock from './CodeBlock.svelte';
  import RichTextLink from './RichTextLink.svelte';

  /** Rich text as this site shows it, from a rich text field or parsed markdown: one place for its overrides. */
  let { content }: { content: LocalessRichTextInput } = $props();

  /** What renders with a component of this app, instead of the default element. */
  const components: LocalessSvelteRichTextComponents = {
    link: RichTextLink,
    codeBlock: CodeBlock,
  };

  /** What keeps the default element, with attributes added. */
  const attributes: LocalessSvelteRichTextAttributes = {
    heading: ({ text }) => ({ id: headingId(text) }),
    h1: { class: 'text-teal-600 dark:text-teal-400' },
    blockquote: { class: 'border-teal-500' },
  };
</script>

<LocalessRichText {content} {components} {attributes} />
