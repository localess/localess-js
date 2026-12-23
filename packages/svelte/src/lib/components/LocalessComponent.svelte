<script lang="ts" generics="T extends ContentData = ContentData">
  import { getComponent, getFallbackComponent } from '../client.js';
  import type { LocalessComponentProps } from '../models/index.js';
  import type { ContentData } from '@localess/model';
  import { localessEditable } from '../utils/index.js';
  import { warnMissingComponent } from './missing-component.js';

  let { data, assets, links, references, locale }: LocalessComponentProps<T> = $props();

  let Comp = $derived(getComponent(data._schema) ?? getFallbackComponent());
  let attrs = $derived(localessEditable(data));
  let missing = $derived(Comp === undefined ? warnMissingComponent(data._schema) : undefined);
</script>

{#if Comp}
  <Comp {data} {assets} {links} {references} {locale} {...attrs} />
{:else if missing}
  <p {...attrs}>No component for schema <b>{missing}</b>. Register a component for <b>{missing}</b>.</p>
{/if}
