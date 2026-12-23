import { getContext, setContext } from 'svelte';

import { defineLocaless as coreDefineLocaless } from './client.js';
import { LOCALESS_CONTEXT_KEY } from './context-key.js';
import type { LocalessClient, LocalessSvelteInitOptions } from './models/index.js';

/**
 * Initializes the Localess client and registers it in Svelte context.
 *
 * Must be called synchronously during a component's initialization — typically
 * the top of a root `+layout.svelte`'s `<script>` block — since Svelte's
 * `setContext` only works during that phase.
 */
export function defineLocaless(options: LocalessSvelteInitOptions): LocalessClient {
  const client = coreDefineLocaless(options);
  setContext(LOCALESS_CONTEXT_KEY, client);
  return client;
}

export function getLocaless(): LocalessClient {
  const client = getContext<LocalessClient | undefined>(LOCALESS_CONTEXT_KEY);
  if (!client) {
    throw new Error('[Localess] getLocaless() called outside a component tree where defineLocaless() ran.');
  }
  return client;
}
