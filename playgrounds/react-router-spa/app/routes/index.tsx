import { redirect } from "react-router";

import { SPACE_DEFAULT_LOCALE } from "~/shared/utils/locales";

/** Every page is under a locale: `/` goes to the space's default one. */
export function clientLoader() {
  return redirect(`/${SPACE_DEFAULT_LOCALE}`);
}
