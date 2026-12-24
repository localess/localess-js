// Sets up rendering, as vite.config.ts configures it, before the app mounts. No token: the client of src/localess.ts has it.
import 'virtual:localess';
import { mount } from 'svelte';

import App from './App.svelte';
import './app.css';

export default mount(App, { target: document.getElementById('app')! });
