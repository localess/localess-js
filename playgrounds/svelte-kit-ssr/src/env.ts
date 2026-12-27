import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  LOCALESS_PREVIEW: {
    description: 'Set it to `true` for the deployment editors open in the Visual Editor: its server then shows drafts.',
    schema: value => value === 'true',
  },
});
