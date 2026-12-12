import { Locale } from './locale';

/**
 * A Localess space — the top-level container for content, schemas, and translations.
 */
export interface Space {
  /**
   * Unique identifier for the object.
   */
  id: string;
  /**
   * Name of the Content
   */
  name: string;
  /**
   * Locales of the space, in the space's order.
   */
  locales: Locale[];
  /**
   * The space's default locale: unknown locales are served in it, and keys missing in a locale are filled from it.
   * Named `localeFallback` before Localess 5.0.0.
   */
  defaultLocale: Locale;
  /**
   * Date and Time at which the Content was created.
   */
  createdAt: string;
  /**
   * Date and Time at which the Content was updated.
   */
  updatedAt: string;
}
