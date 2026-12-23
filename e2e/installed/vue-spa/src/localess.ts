import { localessClient } from '@localess/vue';

export const space = { origin: import.meta.env.VITE_LOCALESS_ORIGIN, spaceId: import.meta.env.VITE_LOCALESS_SPACE_ID };

export const client = localessClient({ ...space, token: import.meta.env.VITE_LOCALESS_PUBLIC_TOKEN });
