<script lang="ts">
  import { type ContentData, type ContentRichText, localessEditableField, LocalessRichText, type LocalessSchemaProps } from '@localess/svelte';

  type Page = ContentData & { _schema: 'Page'; title?: string; content?: ContentRichText };

  let { data }: LocalessSchemaProps<Page> = $props();
</script>

<h1 {...localessEditableField<Page>('title')}>{data.title}</h1>
<LocalessRichText content={data.content} />
