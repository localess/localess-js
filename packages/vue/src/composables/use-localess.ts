import { inject } from 'vue';

import { missingClientMessage } from '../client.js';
import type { LocalessClient } from '../models/index.js';
import { LOCALESS_INJECTION_KEY } from '../plugin/localess-symbol.js';

export function useLocaless(): LocalessClient {
  const client = inject(LOCALESS_INJECTION_KEY);
  if (!client) {
    throw new Error(missingClientMessage('useLocaless()'));
  }
  return client;
}
