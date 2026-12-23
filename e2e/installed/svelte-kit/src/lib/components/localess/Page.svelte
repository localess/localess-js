<script lang="ts">
  import { type ContentData, localessEditableField, type LocalessSchemaProps } from '@localess/svelte';

  type Page = ContentData & { _schema: 'Page'; title?: string };

  let { data }: LocalessSchemaProps<Page> = $props();
</script>

<h1 {...localessEditableField<Page>('title')}>{data.title}</h1>
