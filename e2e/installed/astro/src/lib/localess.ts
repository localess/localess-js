import { localessClient } from '@localess/astro';
import { LOCALESS_API_TOKEN } from 'astro:env/server';

import { space } from './space.ts';

export const client = localessClient({ ...space, token: LOCALESS_API_TOKEN });
