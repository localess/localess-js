<script lang="ts">
  import { LocalessRichText, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/svelte';
  import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

  import type { RichTextPage } from '../../../shared/models/localess';

  import SiteRichText from '../rich-text/SiteRichText.svelte';
  import { VARIANTS } from '../rich-text/variants.js';

  /** Serves `rich-text-page`: a rich text and a markdown field, with the default elements and with every way to change them. */
  let { data }: LocalessSchemaProps<RichTextPage> = $props();
  const markdown = $derived(parseMarkdownToRichText(data.markdown).doc);

  const PROSE = 'prose min-w-0 max-w-none dark:prose-invert **:data-override:outline-1 **:data-override:outline-teal-500/40';
</script>

<main {...localessEditable(data)} class="flex flex-col gap-12">
  {#each VARIANTS as { name, title, components, attributes } (name)}
    <section>
      <h2 data-e2e="variant" class="mb-4 text-2xl font-semibold">{title}</h2>
      <div class="grid gap-8 md:grid-cols-2">
        <div {...localessEditableField<RichTextPage>('richtext')} data-e2e="{name}-richtext" class={PROSE}>
          <LocalessRichText content={data.richtext} {components} {attributes} />
        </div>
        <div {...localessEditableField<RichTextPage>('markdown')} data-e2e="{name}-markdown" class={PROSE}>
          <LocalessRichText content={markdown} {components} {attributes} />
        </div>
      </div>
    </section>
  {/each}
  <section>
    <h2 data-e2e="variant" class="mb-4 text-2xl font-semibold">This site's overrides</h2>
    <div class="grid gap-8 md:grid-cols-2">
      <div {...localessEditableField<RichTextPage>('richtext')} data-e2e="site-richtext" class={PROSE}>
        <SiteRichText content={data.richtext} />
      </div>
      <div {...localessEditableField<RichTextPage>('markdown')} data-e2e="site-markdown" class={PROSE}>
        <SiteRichText content={markdown} />
      </div>
    </div>
  </section>
</main>
