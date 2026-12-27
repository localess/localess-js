import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  LOCALESS_ORIGIN: { public: true },
  LOCALESS_SPACE_ID: { public: true },
  LOCALESS_API_TOKEN: {},
});
