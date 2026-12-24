import { getPage } from '#lib/server/localess.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ content: await getPage('home') });
