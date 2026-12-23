import { defineLocaless } from '@localess/vue';
import { createApp } from 'vue';
import { localessComponents } from 'virtual:localess-vue-components';

import App from './App.vue';
import { localessOptions } from './localess';
import router from './router';

import './app.css';

// Sets up rendering only: the client that fetches, with the token, is in src/localess.ts.
defineLocaless({
  ...localessOptions,
  // Registered from src/components/localess by the localess() plugin in vite.config.ts.
  components: localessComponents,
  // Live editing in the Visual Editor: the browser applies the edits. It does nothing outside an iframe. For a real site,
  // turn it on only in the deployment editors use.
  enableSync: true,
});

const app = createApp(App);

app.use(router);

app.mount('#app');
