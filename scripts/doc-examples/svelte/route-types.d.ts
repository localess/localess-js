import type { Load, ServerLoad } from '@sveltejs/kit';

export type PageLoad = Load;
export type PageServerLoad = ServerLoad;
export type PageData = any;
export type EntryGenerator = () => Record<string, string>[] | Promise<Record<string, string>[]>;
