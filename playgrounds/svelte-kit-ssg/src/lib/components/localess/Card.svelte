<script lang="ts">
  import { type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/svelte';

  import type { Card, Cardplain } from '../../../shared/models/localess';

  /** Serves `card` and `cardplain`: shows the locale a nested block receives. */
  let { data, locale }: LocalessSchemaProps<Card | Cardplain> = $props();
</script>

<article {...localessEditable(data)} class="rounded-lg border p-4">
  <h2 {...localessEditableField<Card>('title')} data-e2e="card">{data.title}</h2>
  <p data-e2e="card-locale">{locale}</p>
</article>
