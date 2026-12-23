import Link from "next/link";
import {notFound} from "next/navigation";
import type {Content} from "@localess/react/ssr";
import {localeName, LOCALES, SPACE_DEFAULT_LOCALE} from "@/shared/utils/locales";
import {client} from "@/shared/utils/localess";
import {resolveLocaleAndSlug} from "@/shared/utils/route";
import {LocalessContentData} from "@/shared/models/localess";
import {ThemeToggle} from "@/components/theme-toggle";
import PageClient from "./page-client";

// `output: 'export'` prerenders every route at build time — there is no request-time
// server, so every navigable locale/slug combination needs its own statically generated
// page via `generateStaticParams` rather than being resolved on demand.
export async function generateStaticParams() {
  const links = await client.getLinks({kind: 'document'});
  const slugs = new Set(['home', ...Object.values(links).map(link => link.fullSlug)]);

  return LOCALES.flatMap(locale => {
    // joined path -> dedupe key; the bare locale root and an explicit "home" slug
    // both resolve to the same content, same as the dynamic playground's fallback.
    // `{path: []}`, added last, is `/`: it redirects to the space's default locale.
    const paths = new Set(Array.from(slugs, slug => `${locale.id}/${slug}`));
    paths.add(locale.id);

    return Array.from(paths, joined => ({path: joined.split('/')}));
  }).concat({path: []});
}

async function fetchData(locale: string | undefined, slug: string): Promise<Content<LocalessContentData>> {
  return client.getContentBySlug<LocalessContentData>(slug, {locale, resolveLink: true, resolveReference: true, resolveAsset: true});
}

export default async function Home({params}: PageProps<'/[[...path]]'>) {
  const {path: segments} = await params
  // A static export has no server to answer `/` with a redirect, and Next's redirect() would need JavaScript: a meta
  // refresh sends the browser on to the space's default locale.
  if (!segments?.length) return <meta httpEquiv="refresh" content={`0;url=/${SPACE_DEFAULT_LOCALE}`}/>;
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
      <PageClient document={document}/>
    </div>
  );
}
