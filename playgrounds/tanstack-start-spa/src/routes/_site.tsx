import { Link, Outlet, createFileRoute, useLocation } from '@tanstack/react-router'
import { client } from '@/shared/localess'
import { localeName, LOCALES, SPACE_DEFAULT_LOCALE } from '@/shared/utils/locales'
import { resolveLocaleAndSlug } from '@/shared/utils/route'
import { ThemeToggle } from '@/components/theme-toggle'

/** The layout of every page. It is not the root route: the build runs that one's `loader`, and would read Localess. */
export const Route = createFileRoute('/_site')({
  // The locale is in the child route's part of the URL, so this match stays the same when it changes.
  shouldReload: true,
  // Reads the space's translations for the URL's locale. The header falls back to each locale's own name without them.
  loader: async ({ location }) => {
    const { locale } = resolveLocaleAndSlug(location.pathname)
    // The client has logged the failure.
    return { translations: await client.getTranslations(locale ?? SPACE_DEFAULT_LOCALE).catch(() => undefined) }
  },
  component: SiteLayout,
})

/** The header, with each locale named from the space's translations. */
function SiteLayout() {
  const { locale } = resolveLocaleAndSlug(useLocation().pathname)
  const { translations } = Route.useLoaderData()

  return (
    <div className="flex flex-col w-full gap-8 mx-auto max-w-5xl">
      <header className="flex items-center justify-center gap-4 py-8">
        <nav className="flex justify-center">
          <ul className="flex rounded-full bg-white/90 px-3 text-sm font-medium text-zinc-800 shadow-lg ring-1 shadow-zinc-800/5 ring-zinc-900/5 backdrop-blur-sm dark:bg-zinc-800/90 dark:text-zinc-200 dark:ring-white/10">
            {LOCALES.map((item) => {
              const isActive = locale === item.id
              return (
                <li key={item.id}>
                  <Link
                    className={
                      'relative block px-3 py-2 transition hover:text-teal-500 dark:hover:text-teal-400' +
                      (isActive ? ' text-teal-500 dark:text-teal-400' : '')
                    }
                    to="/$"
                    params={{ _splat: item.id }}
                    hrefLang={item.id}
                    aria-current={isActive ? 'page' : undefined}
                    data-e2e={`locale-${item.id}`}
                  >
                    {localeName(item, translations)}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
        <ThemeToggle />
      </header>
      <Outlet />
    </div>
  )
}
