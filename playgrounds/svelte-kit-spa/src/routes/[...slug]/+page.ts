import { error, redirect } from '@sveltejs/kit';

import { SPACE_DEFAULT_LOCALE } from '#lib/locales.js';
import { resolveLocaleAndSlug } from '#lib/route.js';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
  if (!params.slug) redirect(307, `/${SPACE_DEFAULT_LOCALE}`);
  const { locale, slug } = resolveLocaleAndSlug(params.slug);
  if (!locale) error(404, `No page at "/${params.slug}": every page is under a locale.`);
  return { locale, slug };
};
