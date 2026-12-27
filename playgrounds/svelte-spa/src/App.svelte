<script lang="ts">
  import ThemeToggle from './components/ThemeToggle.svelte';
  import { client } from './localess';
  import ContentPage from './pages/ContentPage.svelte';
  import { followLink, route, syncRoute } from './router.svelte';
  import { localeName, LOCALES, SPACE_DEFAULT_LOCALE } from './utils/locales';
  import { resolveLocaleAndSlug } from './utils/route';

  const page = $derived(resolveLocaleAndSlug(route.path));
  const locale = $derived(page.locale);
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

<svelte:window onpopstate={syncRoute} />
<svelte:document onclick={followLink} />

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

  {#if page.locale}
    <ContentPage locale={page.locale} slug={page.slug} />
  {:else}
    <section data-e2e="not-found" class="text-center">
      <h1>404</h1>
      <p>No page at "{route.path}": every page is under a locale.</p>
    </section>
  {/if}
</div>
