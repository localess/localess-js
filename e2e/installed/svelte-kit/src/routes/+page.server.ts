import { client } from '#lib/server/localess.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ content: await client.getContentBySlug('home', { resolveLink: true }) });
