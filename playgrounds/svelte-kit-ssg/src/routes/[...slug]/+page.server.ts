import { LocalessApiError } from '@localess/svelte';
import { error, redirect } from '@sveltejs/kit';

import { LOCALES, SPACE_DEFAULT_LOCALE } from '#lib/locales.js';
import { client } from '#lib/server/localess.js';
import { resolveLocaleAndSlug } from '#lib/route.js';
import type { LocalessContentData } from '../../shared/models/localess';
import type { EntryGenerator, PageServerLoad } from './$types';

export const entries: EntryGenerator = async () => {
  const links = await client.getLinks({ kind: 'document' });
  const slugs = new Set(['home', ...Object.values(links).map(link => link.fullSlug)]);
  return [
    { slug: '' },
    ...LOCALES.flatMap(locale => [
      { slug: locale.id },
      ...Array.from(slugs, slug => ({ slug: `${locale.id}/${slug}` })),
    ]),
  ];
};

export const load: PageServerLoad = async ({ params }) => {
  if (!params.slug) redirect(307, `/${SPACE_DEFAULT_LOCALE}`);
  const { locale, slug } = resolveLocaleAndSlug(params.slug);
  if (!locale) error(404, `No page at "/${params.slug}": every page is under a locale.`);
  try {
    const content = await client.getContentBySlug<LocalessContentData>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
    return { content };
  } catch (err) {
    if (err instanceof LocalessApiError && err.status === 404) {
      error(404, `Content not found for slug "${slug}".`);
    }
    throw err;
  }
};
