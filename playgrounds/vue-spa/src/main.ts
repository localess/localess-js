// Sets up rendering, as vite.config.ts configures it: the client that fetches, with the token, is in src/localess.ts.
import 'virtual:localess';

import { createApp } from 'vue';

import App from './App.vue';
import router from './router';

import './app.css';

const app = createApp(App);

app.use(router);

app.mount('#app');
