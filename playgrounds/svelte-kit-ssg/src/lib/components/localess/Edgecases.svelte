<script lang="ts">
  import {
    findAsset,
    findLink,
    findReference,
    getLocaless,
    LocalessComponent,
    type LocalessSchemaProps,
    localessEditable,
  } from '@localess/svelte';

  import type { Edgecases, Target, Targetref } from '../../../shared/models/localess';

  import { localeHref } from '#lib/route.js';

  /** Serves `edgecases`: what each link, reference and asset field resolves to, `none` when it resolves to nothing. */
  let { data, links, references, assets, locale }: LocalessSchemaProps<Edgecases> = $props();

  const LINKS = ['emptyLink', 'emptyContentLink', 'folderLink', 'unpublishedLink', 'deletedLink'] as const;
  const REFERENCES = ['emptyReference', 'unpublishedReference', 'deletedReference', 'nestedReference'] as const;
  const ASSETS = ['emptyAsset', 'deletedAsset'] as const;

  const client = getLocaless();
  const nested = $derived(findReference<Targetref>(references, data.nestedReference));
</script>

<main {...localessEditable(data)} class="flex flex-col gap-2">
  <h1>{data.title}</h1>
  <ul>
    {#each LINKS as key (key)}
      <li><a data-e2e={key} href={localeHref(findLink(links, data[key]), data[key], locale)}>{key}</a></li>
    {/each}
  </ul>
  <ul>
    {#each REFERENCES as key (key)}
      <li data-e2e={key}>{findReference<Target>(references, data[key])?.data?.title ?? 'none'}</li>
    {/each}
  </ul>
  <ul>
    {#each ASSETS as key (key)}
      <li data-e2e={key} data-url={client.assetLink(data[key])}>{findAsset(assets, data[key])?.name ?? 'none'}</li>
    {/each}
  </ul>
  {#if nested?.data}
    <LocalessComponent data={nested.data} {links} {references} {assets} {locale} />
  {/if}
</main>
