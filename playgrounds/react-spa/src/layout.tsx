import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { getLocalessClient } from "@localess/react";

import { ThemeToggle } from "./components/theme-toggle";
import { localeName, LOCALES, SPACE_DEFAULT_LOCALE } from "./utils/locales";
import { resolveLocaleAndSlug } from "./utils/route";

/** The header, with each locale named from the space's translations, read in the browser for the URL's locale. */
export function Layout() {
  const { pathname } = useLocation();
  const { locale } = resolveLocaleAndSlug(pathname);
  const translationsLocale = locale ?? SPACE_DEFAULT_LOCALE;
  const [translations, setTranslations] = useState<{ locale: string; values?: Record<string, string> }>();

  useEffect(() => {
    let current = true;
    getLocalessClient()
      .getTranslations(translationsLocale)
      .then(
        values => current && setTranslations({ locale: translationsLocale, values }),
        // The header falls back to each locale's own name; the client has logged the failure.
        () => current && setTranslations({ locale: translationsLocale }),
      );
    return () => {
      current = false;
    };
  }, [translationsLocale]);

  const names = translations?.locale === translationsLocale ? translations.values : undefined;

  return (
    <div className="flex flex-col w-full gap-8 mx-auto max-w-5xl">
      <header className="flex items-center justify-center gap-4 py-8">
        <nav className="flex justify-center">
          <ul className="flex rounded-full bg-white/90 px-3 text-sm font-medium text-zinc-800 shadow-lg ring-1 shadow-zinc-800/5 ring-zinc-900/5 backdrop-blur-sm dark:bg-zinc-800/90 dark:text-zinc-200 dark:ring-white/10">
            {LOCALES.map(item => {
              const isActive = locale === item.id;
              return (
                <li key={item.id}>
                  <Link
                    className={
                      "relative block px-3 py-2 transition hover:text-teal-500 dark:hover:text-teal-400" +
                      (isActive ? " text-teal-500 dark:text-teal-400" : "")
                    }
                    to={"/" + item.id}
                    hrefLang={item.id}
                    aria-current={isActive ? "page" : undefined}
                    data-e2e={`locale-${item.id}`}
                  >
                    {localeName(item, names)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <ThemeToggle />
      </header>
      <Outlet />
    </div>
  );
}
