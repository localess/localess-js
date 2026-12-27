<script lang="ts">
  import type { LocalessSvelteRichTextComponentProps } from '@localess/svelte';

  import { leavesSite } from '../../utils/rich-text';

  /** A link in a rich text: one to another site asks the visitor first, any other works as usual. */
  let { children, href, target, rel }: LocalessSvelteRichTextComponentProps['link'] = $props();

  let asking = $state(false);
  let dialog = $state<HTMLDialogElement>();
  $effect(() => dialog?.showModal());

  function ask(event: MouseEvent) {
    event.preventDefault();
    asking = true;
  }
</script>

{#if leavesSite(href)}
  <a {href} {target} {rel} data-e2e="leave-link" class="text-teal-600 dark:text-teal-400" onclick={ask}>{@render children()}</a>
  {#if asking}
    <dialog
      bind:this={dialog}
      onclose={() => (asking = false)}
      data-e2e="leave-dialog"
      aria-labelledby="leave-site"
      class="not-prose m-auto max-w-md rounded-lg bg-white p-6 text-zinc-800 shadow-xl backdrop:bg-zinc-900/60 dark:bg-zinc-800 dark:text-zinc-200"
    >
      <h2 id="leave-site" class="text-lg font-semibold">You are leaving our site</h2>
      <p class="my-4 break-words">{href} opens in a new tab.</p>
      <form method="dialog" class="flex justify-end gap-4">
        <button data-e2e="leave-stay">Stay here</button>
        <a
          {href}
          target="_blank"
          rel="noopener noreferrer"
          data-e2e="leave-continue"
          class="font-semibold text-teal-600 dark:text-teal-400"
          onclick={() => dialog?.close()}
        >
          Continue
        </a>
      </form>
    </dialog>
  {/if}
{:else}
  <a {href} {target} {rel} data-e2e="site-link">{@render children()}</a>
{/if}
