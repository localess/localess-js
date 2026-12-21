import { HeadContent, Link, Scripts, createRootRoute, useLocation } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import appCss from '../styles.css?url'
import { getTranslations } from '@/shared/server/get-translations'
import { localeName, LOCALES, SPACE_DEFAULT_LOCALE } from '@/shared/utils/locales'
import { resolveLocaleAndSlug } from '@/shared/utils/route'
import { ThemeToggle } from '@/components/theme-toggle'
import 'virtual:localess-init'

export const Route = createRootRoute({
  shouldReload: true,
  loader: async ({ location }) => {
    const { locale } = resolveLocaleAndSlug(location.pathname.replace(/^\//, ''))
    return { translations: await getTranslations({ data: { locale: locale ?? SPACE_DEFAULT_LOCALE } }) }
  },
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'TanStack Start Starter',
      },
    ],
    links: [
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: () => (
    <div className="p-8 text-center">
      <h1 className="text-2xl font-bold">404 — Page Not Found</h1>
    </div>
  ),
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  const { locale } = resolveLocaleAndSlug(pathname.replace(/^\//, ''))
  const { translations } = Route.useLoaderData()

  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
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
          {children}
        </div>
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
