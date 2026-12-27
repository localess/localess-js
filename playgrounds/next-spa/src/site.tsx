'use client';

import {useEffect} from "react";
import {usePathname} from "next/navigation";
import {defineLocaless, LocalessApiError, LocalessDocument} from "@localess/react";
import {ThemeToggle} from "@/components/theme-toggle";
import {SiteLink} from "@/shared/components/site-link";
import {client, localessOptions} from "@/shared/localess";
import type {LocalessContentData} from "@/shared/models/localess";
import {components} from "@/shared/utils/localess-components";
import {localeName, LOCALES, SPACE_DEFAULT_LOCALE} from "@/shared/utils/locales";
import {resolveLocaleAndSlug} from "@/shared/utils/route";
import {useLoaded} from "@/shared/utils/use-loaded";

// Live editing in the Visual Editor: the browser applies the edits. It does nothing outside an iframe. For a real site, turn it on only in
// the deployment editors use.
defineLocaless({...localessOptions, enableSync: true, components});

/** The whole site: the header, and the page at the URL. */
export function Site() {
  const pathname = usePathname();
  const {locale, slug} = resolveLocaleAndSlug(pathname.split("/").filter(Boolean));
  const translationsLocale = locale ?? SPACE_DEFAULT_LOCALE;
  // The header falls back to each locale's own name without them; the client has logged the failure.
  const translations = useLoaded(translationsLocale, () => client.getTranslations(translationsLocale))?.value;

  // Every page is under a locale: `/` goes to the space's default one.
  useEffect(() => {
    if (pathname === "/") window.history.replaceState(null, "", `/${SPACE_DEFAULT_LOCALE}`);
  }, [pathname]);

  return (
    <div className="flex flex-col w-full gap-8 mx-auto max-w-5xl">
      <header className="flex items-center justify-center gap-4 py-8">
        <nav className="flex justify-center">
          <ul
            className="flex rounded-full bg-white/90 px-3 text-sm font-medium text-zinc-800 shadow-lg ring-1 shadow-zinc-800/5 ring-zinc-900/5 backdrop-blur-sm dark:bg-zinc-800/90 dark:text-zinc-200 dark:ring-white/10">
            {
              LOCALES.map(item => {
                const isActive = locale === item.id
                return (
                  <li key={item.id}>
                    <SiteLink
                      className={
                        "relative block px-3 py-2 transition hover:text-teal-500 dark:hover:text-teal-400" +
                        (isActive ? " text-teal-500 dark:text-teal-400" : "")
                      }
                      href={"/" + item.id}
                      hrefLang={item.id}
                      aria-current={isActive ? "page" : undefined}
                      data-e2e={`locale-${item.id}`}>
                      {localeName(item, translations)}
                    </SiteLink>
                  </li>
                )
              })
            }
          </ul>
        </nav>
        <ThemeToggle/>
      </header>
      {locale ? <ContentPage locale={locale} slug={slug}/> : pathname !== "/" && <MissingPage/>}
    </div>
  );
}

/** The document at a slug, with the Visual Editor's live edits applied; or the missing page, or a message when Localess is down. */
function ContentPage({locale, slug}: {locale: string; slug: string}) {
  const page = useLoaded(`${locale}/${slug}`, () =>
    client.getContentBySlug<LocalessContentData>(slug, {locale, resolveLink: true, resolveReference: true, resolveAsset: true}),
  );

  if (!page) return null;
  if (page.value) return <LocalessDocument document={page.value}/>;
  if (page.error instanceof LocalessApiError && page.error.status === 404) return <MissingPage/>;
  // Anything else means Localess could not serve the page right now: an outage, a network error, a token problem.
  return (
    <section data-e2e="error" role="alert" className="text-center">
      <h1>Error</h1>
      <p>The content could not be loaded. Try again later.</p>
    </section>
  );
}

function MissingPage() {
  return (
    <section data-e2e="not-found" className="text-center">
      <h1>404</h1>
      <p>There is no page here.</p>
    </section>
  );
}
