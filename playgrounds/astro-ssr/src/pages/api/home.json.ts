import { resolveAsset } from '@localess/astro';
import type { APIRoute } from 'astro';
import { client } from '@/lib/localess.ts';

/** An endpoint: the client and `resolveAsset()` work here as in a page, whether or not a page was rendered before. */
export const GET: APIRoute = async () => {
  const { id } = await client.getContentBySlug('home');
  return Response.json({ id, image: resolveAsset({ kind: 'asset', uri: 'images/logo.png' }, { w: 800 }) });
};
