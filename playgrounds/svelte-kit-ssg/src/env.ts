import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  LOCALESS_PREVIEW: {
    description: 'Set it to `true` for the build editors open in the Visual Editor: it then prerenders drafts.',
    schema: value => value === 'true',
  },
});
