<script lang="ts">
  import { defineLocaless } from '@localess/svelte';
  import { page } from '$app/state';
  import type { Snippet } from 'svelte';

  import Button from '#lib/components/localess/Button.svelte';
  import Card from '#lib/components/localess/Card.svelte';
  import Edgecases from '#lib/components/localess/Edgecases.svelte';
  import Fields from '#lib/components/localess/Fields.svelte';
  import Level from '#lib/components/localess/Level.svelte';
  import Page from '#lib/components/localess/Page.svelte';
  import RichTextPage from '#lib/components/localess/RichTextPage.svelte';
  import Target from '#lib/components/localess/Target.svelte';
  import { localeName, LOCALES, SPACE_DEFAULT_LOCALE } from '#lib/locales.js';
  import { resolveLocaleAndSlug } from '#lib/route.js';
  import ThemeToggle from '#lib/ThemeToggle.svelte';

  import '../app.css';

  let { children }: { children: Snippet } = $props();

  const client = defineLocaless({
    origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
    spaceId: 'e2e-space', // Replace it for your spaceId
    token: 'pub_E2ePublicToken000000000000000000000000', // Replace it for your token — public: it is in the bundle every visitor downloads
    debug: true,
    enableSync: true,
    components: {
      Page,
      Button,
      fieldsplain: Fields,
      fieldsi18n: Fields,
      card: Card,
      cardplain: Card,
      nestedpage: Level,
      level1: Level,
      level2: Level,
      level3: Level,
      level4: Level,
      level5: Level,
      target: Target,
      targetref: Target,
      edgecases: Edgecases,
      'rich-text-page': RichTextPage,
    },
  });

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
