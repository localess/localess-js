import 'server-only';

import { defineLocaless, localessClient } from '@localess/react/rsc';

import { Page } from '@/components/localess/page';

const space = { origin: process.env.LOCALESS_ORIGIN!, spaceId: process.env.LOCALESS_SPACE_ID! };

export const client = localessClient({ ...space, token: process.env.LOCALESS_API_TOKEN! });

defineLocaless({ ...space, components: { Page }, fallbackComponent: false, enableSync: true });
