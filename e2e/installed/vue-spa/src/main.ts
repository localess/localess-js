import 'virtual:localess';

import { createApp } from 'vue';

import ContentPage from './ContentPage.vue';

createApp(ContentPage, { slug: 'home', locale: 'en' }).mount('#app');
