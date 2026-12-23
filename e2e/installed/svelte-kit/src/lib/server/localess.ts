import { localessClient } from '@localess/svelte';
import { LOCALESS_API_TOKEN } from '$app/env/private';
import { LOCALESS_ORIGIN, LOCALESS_SPACE_ID } from '$app/env/public';

export const client = localessClient({ origin: LOCALESS_ORIGIN, spaceId: LOCALESS_SPACE_ID, token: LOCALESS_API_TOKEN });
