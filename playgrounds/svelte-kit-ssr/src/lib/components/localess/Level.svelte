<script lang="ts">
  import { LocalessComponent, type LocalessSchemaProps, localessEditable, localessEditableField } from '@localess/svelte';

  import type { Level1, Level2, Level3, Level4, Level5, Nestedpage } from '../../../shared/models/localess';

  /** Serves `nestedpage` and `level1` to `level5`: its title, then its child, which this component serves too. */
  let { data, links, references, assets, locale }: LocalessSchemaProps<Nestedpage | Level1 | Level2 | Level3 | Level4 | Level5> = $props();
  const child = $derived('child' in data ? data.child : undefined);
</script>

<section {...localessEditable(data)} class="flex flex-col gap-2 border-l pl-4">
  <h2 {...localessEditableField<Level1>('title')} data-e2e="level">{data.title}</h2>
  {#if child}
    <LocalessComponent data={child} {links} {references} {assets} {locale} />
  {/if}
</section>
