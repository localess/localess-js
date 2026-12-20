<script lang="ts" generics="T extends ContentData = ContentData">
  import { getComponent, getFallbackComponent } from '../client';
  import type { LocalessComponentProps } from '../models';
  import type { ContentData } from '@localess/model';
  import {localessEditable} from "$lib/utils";

  let { data, assets, links, references, locale }: LocalessComponentProps<T> = $props();

  let Comp = $derived(getComponent(data._schema));
  let Fallback = $derived(getFallbackComponent());
  let attrs = $derived(localessEditable(data));
</script>

{#if Comp}
  <Comp {data} {assets} {links} {references} {locale} {...attrs} />
{:else if Fallback}
  <Fallback {data} {assets} {links} {references} {locale} />
{:else}
  <p>LocalessComponent could not find component with key <b>{data._schema}</b>. Please check if your configuration is correct.</p>
{/if}
