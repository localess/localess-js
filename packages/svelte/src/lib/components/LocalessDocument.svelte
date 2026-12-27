<script lang="ts" generics="T extends ContentData = ContentData">
  import { untrack } from 'svelte';

  import { FONT_BOLD, FONT_NORMAL } from '../console.js';
  import { localessSyncOnDocument } from '../client.js';
  import LocalessComponent from './LocalessComponent.svelte';
  import type { LocalessDocumentProps } from '../models/index.js';
  import { applyLiveEdit } from '../utils/index.js';
  import type { ContentData } from '@localess/model';

  let { document }: LocalessDocumentProps<T> = $props();

  let content = $state.raw(untrack(() => document));

  // Re-syncs whenever the `document` prop itself changes — e.g. client-side navigation to a new
  // slug in SvelteKit reuses this component instance and just updates its props, so without this
  // the previously rendered content would stick even though `document` now points elsewhere.
  $effect(() => {
    content = document;
  });

  $effect(() => {
    if (!content.data) {
      console.error('LocalessDocument property %cdocument.data%c is not provided.', FONT_BOLD, FONT_NORMAL);
    }
  });

  $effect(() =>
    // Only this document's edits apply; the page may render several documents.
    localessSyncOnDocument<T>(document.id, (_data, event) => {
      content = applyLiveEdit(content, event);
    })
  );
</script>

{#if content.data}
  <LocalessComponent data={content.data} assets={content.assets} links={content.links} references={content.references} locale={content.locale} />
{:else}
  <p>LocalessDocument property <b>document.data</b> is not provided.</p>
{/if}
