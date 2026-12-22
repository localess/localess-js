<script lang="ts" generics="T extends ContentData = ContentData">
  import { getComponent, getFallbackComponent } from '../client.js';
  import type { LocalessComponentProps } from '../models/index.js';
  import type { ContentData } from '@localess/model';
  import { localessEditable } from '../utils/index.js';
  import { warnMissingComponent } from './missing-component.js';

  let { data, assets, links, references, locale }: LocalessComponentProps<T> = $props();

  let Comp = $derived(getComponent(data._schema));
  let Fallback = $derived(getFallbackComponent());
  let attrs = $derived(localessEditable(data));
  let missing = $derived(Comp || Fallback || Fallback === false ? undefined : warnMissingComponent(data._schema));
</script>

{#if Comp}
  <Comp {data} {assets} {links} {references} {locale} {...attrs} />
{:else if Fallback}
  <Fallback {data} {assets} {links} {references} {locale} />
{:else if missing}
  <p>No component for schema <b>{missing}</b>. Register a component for <b>{missing}</b>.</p>
{/if}
