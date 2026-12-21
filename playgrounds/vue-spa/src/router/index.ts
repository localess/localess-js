import { createRouter, createWebHistory } from 'vue-router';

import { SPACE_DEFAULT_LOCALE } from '@/utils/locales';
import ContentView from '@/views/ContentView.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    // Every page is under a locale: `/` goes to the space's default one.
    { path: '/', redirect: `/${SPACE_DEFAULT_LOCALE}` },
    // Every other path is a document's slug under a locale, which ContentView reads from Localess.
    { path: '/:pathMatch(.*)*', component: ContentView },
  ],
});

export default router;
