import { useLocalessServerClient } from '#localess/server';

export default defineEventHandler(event => {
  const locale = getQuery(event).locale;
  if (typeof locale !== 'string' || !locale) {
    throw createError({ statusCode: 400, statusMessage: 'The query parameter "locale" is required.' });
  }
  return useLocalessServerClient().getTranslations(locale);
});
