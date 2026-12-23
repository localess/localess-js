<script module lang="ts">
  export { escapeAttr, escapeHtml, renderRichTextToHtml, sanitizeUrl } from '@localess/richtext';
</script>

<script lang="ts">
  import { buildRichTextTree, type RichTextTreeNode } from '@localess/richtext';
  import { type Component, getContext } from 'svelte';

  import { LOCALESS_CONTEXT_KEY } from '../context-key.js';
  import type {
    LocalessClient,
    LocalessRichTextAssetLink,
    LocalessRichTextInput,
    LocalessSvelteRichTextAttributes,
    LocalessSvelteRichTextComponents,
  } from '../models/index.js';

  let {
    content,
    components,
    attributes,
    assetLink,
  }: {
    content: LocalessRichTextInput;
    components?: LocalessSvelteRichTextComponents;
    attributes?: LocalessSvelteRichTextAttributes;
    /** Builds the `src` of the images that show an asset, by default their address in the space `defineLocaless` set up. */
    assetLink?: LocalessRichTextAssetLink;
  } = $props();

  const client = getContext<LocalessClient | undefined>(LOCALESS_CONTEXT_KEY);

  let tree = $derived(
    buildRichTextTree<Component<any>>(content, { components, attributes, assetLink: assetLink ?? client?.assetLink })
  );
</script>

{#snippet render(nodes: RichTextTreeNode<Component<any>>[])}
  {#each nodes as node}
    {#if node.kind === 'text'}
      {node.text}
    {:else if node.kind === 'component'}
      {#if node.children.length > 0}
        <node.component {...node.props}>{@render render(node.children)}</node.component>
      {:else}
        <node.component {...node.props} />
      {/if}
    {:else if node.children.length > 0}
      <svelte:element this={node.tag} {...node.attrs}>{@render render(node.children)}</svelte:element>
    {:else}
      <svelte:element this={node.tag} {...node.attrs} />
    {/if}
  {/each}
{/snippet}

{@render render(tree)}
