import { defineLocaless } from '@localess/vue';
import { createApp } from 'vue';
import { localessComponents } from 'virtual:localess-vue-components';

import ContentPage from './ContentPage.vue';
import { space } from './localess';

defineLocaless({ ...space, components: localessComponents, fallbackComponent: false, enableSync: true });

createApp(ContentPage, { slug: 'home', locale: 'en' }).mount('#app');
