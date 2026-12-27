import { localessClient, type LocalessClient } from '@localess/vue';

let client: LocalessClient | undefined;

/** Fetches the content, in the browser: this app has no server. The token comes from `runtimeConfig.public` in `nuxt.config.ts`. */
export function useBrowserClient(): LocalessClient {
  const { localess, localessToken } = useRuntimeConfig().public;
  return (client ??= localessClient({ origin: localess.origin, spaceId: localess.spaceId, token: localessToken, debug: true }));
}
