import Link from "next/link";
import {notFound, redirect} from "next/navigation";
import { Content, LocalessDocument, LocalessApiError} from "@localess/react/rsc";
import {localeName, LOCALES, SPACE_DEFAULT_LOCALE} from "@/shared/utils/locales";
import {client} from "@/shared/utils/localess";
import {resolveLocaleAndSlug} from "@/shared/utils/route";
import {LocalessContentData} from "@/shared/models/localess";
import {ThemeToggle} from "@/components/theme-toggle";

async function fetchData(locale: string | undefined, slug: string): Promise<Content<LocalessContentData>> {
  try {
    return await client.getContentBySlug<LocalessContentData>(slug, {locale, resolveLink: true, resolveReference: true, resolveAsset: true});
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }
}

export default async function Home({params}: PageProps<'/[[...path]]'>) {
  const {path: segments} = await params
  if (!segments?.length) redirect(`/${SPACE_DEFAULT_LOCALE}`);
  const {locale, slug} = resolveLocaleAndSlug(segments)
  if (!locale) notFound();
  const [document, translations] = await Promise.all([
    fetchData(locale, slug),
    client.getTranslations(locale),
  ]);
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
                    <Link
                      className={
                        "relative block px-3 py-2 transition hover:text-teal-500 dark:hover:text-teal-400" +
                        (isActive ? " text-teal-500 dark:text-teal-400" : "")
                      }
                      href={"/" + item.id}
                      hrefLang={item.id}
                      aria-current={isActive ? "page" : undefined}
                      data-e2e={`locale-${item.id}`}>
                      {localeName(item, translations)}
                    </Link>
                  </li>
                )
              })
            }
          </ul>
        </nav>
        <ThemeToggle />
      </header>
      <LocalessDocument document={document} />
    </div>
  );
}
