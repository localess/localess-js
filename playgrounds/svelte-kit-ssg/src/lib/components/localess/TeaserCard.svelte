<script lang="ts">
  import { type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/svelte';

  import type { TeaserCard } from '../../../shared/models/localess';

  let { data }: LocalessSchemaProps<TeaserCard> = $props();
</script>

<article {...localessEditable(data)} class="w-full max-w-md rounded-lg border p-4">
  <h2 {...localessEditableField<TeaserCard>('title')} class="font-semibold">{data.title}</h2>
  <p {...localessEditableField<TeaserCard>('text')}>{data.text}</p>
</article>
