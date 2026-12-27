import { RouteMeta } from '@analogjs/router';
import { SPACE_DEFAULT_LOCALE } from '../shared/utils/locales';

/** Every page is under a locale: `/` goes to the space's default one. */
export const routeMeta: RouteMeta = { redirectTo: `/${SPACE_DEFAULT_LOCALE}`, pathMatch: 'full' };
