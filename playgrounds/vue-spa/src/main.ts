import { Localess } from '@localess/vue';
import { createApp } from 'vue';
import { localessComponents } from 'virtual:localess-vue-components';

import App from './App.vue';
import router from './router';

import './app.css';

const app = createApp(App);

app.use(router);
app.use(Localess, {
  origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
  spaceId: 'e2e-space', // Replace it for your spaceId
  token: 'pub_E2ePublicToken000000000000000000000000', // Replace it for your token — public: it is in the bundle every visitor downloads
  // Registered from src/components/localess by the localess() plugin in vite.config.ts.
  components: localessComponents,
  // Live editing in the Visual Editor: the browser applies the edits. It does nothing outside an iframe. For a real site,
  // turn it on only in the deployment editors use.
  enableSync: true,
  debug: true,
});

app.mount('#app');
