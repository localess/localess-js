import {localessInit} from "@localess/react/ssr";
import {localessOptions} from "@/shared/utils/localess-options";

/** The build's client: it fetches the pages at build time. The browser renders them with its own, in `page-client.tsx`. */
export const localessClient = localessInit(localessOptions)

export type Locale = {
  id: string;
  name: string;
}

export const LOCALES: Locale[] = [
  {
    id: 'en',
    name: 'English'
  },
  {
    id: 'fr',
    name: 'French'
  },
  {
    id: 'de',
    name: 'German'
  },
  {
    id: 'es',
    name: 'Spanish'
  },
  {
    id: 'ro',
    name: 'Romanian'
  },
  {
    id: 'ru',
    name: 'Russian'
  }
]

/** The space's default locale: `/` redirects to it, and a page outside every locale (a 404) shows its translations. Replace it for your space's. */
export const SPACE_DEFAULT_LOCALE = 'en';

/** The locale's name in the page's language, from the space's translations (`locale.<id>`); its `name` without them. */
export function localeName(locale: Locale, translations?: Record<string, string>): string {
  return translations?.[`locale.${locale.id}`] ?? locale.name;
}
