import { client } from '#lib/server/localess.js';
import { SPACE_DEFAULT_LOCALE } from '#lib/locales.js';
import { resolveLocaleAndSlug } from '#lib/route.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ url }) => {
  const { locale } = resolveLocaleAndSlug(url.pathname);
  return { translations: await client.getTranslations(locale ?? SPACE_DEFAULT_LOCALE) };
};
