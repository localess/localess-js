<script lang="ts">
  // Sets up rendering, as vite.config.ts configures it: no token, as the layout runs in the browser too.
  import 'virtual:localess';
  import { page } from '$app/state';
  import type { Snippet } from 'svelte';

  import { client } from '#lib/localess.js';
  import { localeName, LOCALES, SPACE_DEFAULT_LOCALE } from '#lib/locales.js';
  import { resolveLocaleAndSlug } from '#lib/route.js';
  import ThemeToggle from '#lib/ThemeToggle.svelte';

  import '../app.css';

  let { children }: { children: Snippet } = $props();

  let locale = $derived(resolveLocaleAndSlug(page.url.pathname).locale);
  let translations = $state<Record<string, string>>();

  $effect(() => {
    let current = true;
    client.getTranslations(locale ?? SPACE_DEFAULT_LOCALE).then(
      loaded => {
        if (current) translations = loaded;
      },
      () => {
        // The nav falls back to each locale's own name; the client has logged the failure.
        if (current) translations = undefined;
      }
    );
    return () => {
      current = false;
    };
  });

  function localeLinkClass(id: string): string {
    const classes = 'relative block px-3 py-2 transition hover:text-teal-500 dark:hover:text-teal-400';
    return locale === id ? `${classes} text-teal-500 dark:text-teal-400` : classes;
  }
</script>

<div class="mx-auto flex w-full max-w-5xl flex-col gap-8">
  <header class="flex items-center justify-center gap-4 py-8">
    <nav class="flex justify-center">
      <ul
        class="flex rounded-full bg-white/90 px-3 text-sm font-medium text-zinc-800 shadow-lg ring-1 shadow-zinc-800/5 ring-zinc-900/5 backdrop-blur-sm dark:bg-zinc-800/90 dark:text-zinc-200 dark:ring-white/10"
      >
        {#each LOCALES as item (item.id)}
          <li>
            <a
              href={`/${item.id}`}
              class={localeLinkClass(item.id)}
              aria-current={locale === item.id ? 'page' : undefined}
              data-e2e="locale-{item.id}"
            >
              {localeName(item, translations)}
            </a>
          </li>
        {/each}
      </ul>
    </nav>
    <ThemeToggle />
  </header>

  {@render children()}
</div>
