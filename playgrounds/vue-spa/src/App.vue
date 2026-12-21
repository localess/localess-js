<script setup lang="ts">
import { useLocaless } from '@localess/vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';

import ThemeToggle from '@/components/ThemeToggle.vue';
import { localeName, LOCALES, SPACE_DEFAULT_LOCALE } from '@/utils/locales';
import { resolveLocaleAndSlug } from '@/utils/route';

const route = useRoute();
const client = useLocaless();
const locale = computed(() => resolveLocaleAndSlug(route.path).locale);
const translations = ref<Record<string, string>>();

watch(
  () => locale.value ?? SPACE_DEFAULT_LOCALE,
  async id => {
    try {
      const loaded = await client.getTranslations(id);
      if ((locale.value ?? SPACE_DEFAULT_LOCALE) === id) translations.value = loaded;
    } catch {
      // The header falls back to each locale's own name; the client has logged the failure.
      if ((locale.value ?? SPACE_DEFAULT_LOCALE) === id) translations.value = undefined;
    }
  },
  { immediate: true }
);

function localeLinkClass(id: string): string {
  const classes = 'relative block px-3 py-2 transition hover:text-teal-500 dark:hover:text-teal-400';
  return locale.value === id ? `${classes} text-teal-500 dark:text-teal-400` : classes;
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-5xl flex-col gap-8">
    <header class="flex items-center justify-center gap-4 py-8">
      <nav class="flex justify-center">
        <ul
          class="flex rounded-full bg-white/90 px-3 text-sm font-medium text-zinc-800 shadow-lg ring-1 shadow-zinc-800/5 ring-zinc-900/5 backdrop-blur-sm dark:bg-zinc-800/90 dark:text-zinc-200 dark:ring-white/10"
        >
          <li v-for="item in LOCALES" :key="item.id">
            <RouterLink
              :to="`/${item.id}`"
              :class="localeLinkClass(item.id)"
              :aria-current="locale === item.id ? 'page' : undefined"
              :data-e2e="`locale-${item.id}`"
            >
              {{ localeName(item, translations) }}
            </RouterLink>
          </li>
        </ul>
      </nav>
      <ThemeToggle />
    </header>

    <RouterView />
  </div>
</template>
