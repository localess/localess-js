<script lang="ts">
  import { findReference, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/svelte';

  import type { Target, Targetref } from '../../../shared/models/localess';

  /** Serves `target` and `targetref`: its title, and the title of the document a `targetref` references. */
  let { data, references }: LocalessSchemaProps<Target | Targetref> = $props();
  const referenced = $derived(
    'reference' in data ? (findReference<Target>(references, data.reference)?.data?.title ?? 'none') : undefined
  );
</script>

<main {...localessEditable(data)} class="flex flex-col gap-2">
  <h1 {...localessEditableField<Target>('title')} data-e2e="target">{data.title}</h1>
  {#if referenced}
    <p data-e2e="target-reference">{referenced}</p>
  {/if}
</main>
