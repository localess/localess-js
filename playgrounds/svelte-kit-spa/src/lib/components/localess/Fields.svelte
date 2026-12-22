<script lang="ts">
  import {
    findAsset,
    findLink,
    findReference,
    getLocaless,
    LocalessComponent,
    LocalessRichText,
    type LocalessSchemaProps,
    localessEditable,
    localessEditableField,
  } from '@localess/svelte';
  import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

  import type { Fieldsi18n, Fieldsplain, Target } from '../../../shared/models/localess';

  import { localeHref } from '#lib/route.js';

  import SiteRichText from '../rich-text/SiteRichText.svelte';

  /** Serves `fieldsplain` and `fieldsi18n`: one field of every kind. */
  let { data, links, references, assets, locale }: LocalessSchemaProps<Fieldsplain | Fieldsi18n> = $props();
  const client = getLocaless();
  const title = (reference: Fieldsplain['reference']) => findReference<Target>(references, reference)?.data?.title ?? 'none';
  const asset = $derived(findAsset(assets, data.asset));
  const markdown = $derived(parseMarkdownToRichText(data.markdown).doc);
</script>

<main {...localessEditable(data)} class="flex flex-col gap-2">
  <h1 {...localessEditableField<Fieldsplain>('text')} data-e2e="text">{data.text}</h1>
  <p {...localessEditableField<Fieldsplain>('textarea')} data-e2e="textarea" class="whitespace-pre-line">{data.textarea}</p>
  {#if data.richtext}
    <div {...localessEditableField<Fieldsplain>('richtext')} class="prose dark:prose-invert">
      <LocalessRichText content={data.richtext} />
    </div>
  {/if}
  <div data-e2e="markdown" class="prose dark:prose-invert">
    <LocalessRichText content={markdown} />
  </div>
  <div data-e2e="custom-richtext" class="prose dark:prose-invert">
    <SiteRichText content={data.richtext} />
  </div>
  <div data-e2e="custom-markdown" class="prose dark:prose-invert">
    <SiteRichText content={markdown} />
  </div>
  <p data-e2e="number">{data.number}</p>
  <p data-e2e="color" style:color={data.color}>{data.color}</p>
  <time data-e2e="date" datetime={data.date}>{data.date}</time>
  <time data-e2e="datetime" datetime={data.datetime}>{data.datetime}</time>
  <p data-e2e="boolean">{String(data.boolean)}</p>
  <p data-e2e="option">{data.option}</p>
  <p data-e2e="options">{data.options?.join(', ')}</p>
  <a data-e2e="link" href={localeHref(findLink(links, data.link), data.link, locale)} target={data.link?.target === '_self' ? undefined : data.link?.target}>{data.link?.type}</a>
  <p data-e2e="reference">{title(data.reference)}</p>
  <ul>
    {#each data.references ?? [] as item, index (index)}
      <li data-e2e="references">{title(item)}</li>
    {/each}
  </ul>
  {#if data.asset}
    <figure>
      <img data-e2e="asset" src={client.assetLink(data.asset)} alt={asset?.alt ?? ''} width={asset?.width} height={asset?.height} />
      <figcaption data-e2e="asset-name">{asset?.name ?? 'none'}</figcaption>
    </figure>
  {/if}
  <ul>
    {#each data.assets ?? [] as item, index (index)}
      <li data-e2e="assets">{findAsset(assets, item)?.name ?? 'none'}</li>
    {/each}
  </ul>
  <p data-e2e="locale">{locale}</p>
  {#if data.block}
    <LocalessComponent data={data.block} {links} {references} {assets} {locale} />
  {/if}
  {#each data.blocks ?? [] as block (block._id)}
    <LocalessComponent data={block} {links} {references} {assets} {locale} />
  {/each}
</main>
