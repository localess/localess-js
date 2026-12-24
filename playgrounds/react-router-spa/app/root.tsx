import {
  isRouteErrorResponse,
  Link,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  type ShouldRevalidateFunctionArgs,
} from "react-router";

import type { Route } from "./+types/root";
import { client } from "~/shared/localess";
import { localeName, LOCALES, SPACE_DEFAULT_LOCALE } from "~/shared/utils/locales";
import { resolveLocaleAndSlug } from "~/shared/utils/route";
import { ThemeToggle } from "~/components/theme-toggle";
import "./app.css";
import "virtual:localess";

export const links: Route.LinksFunction = () => [];

export function meta() {
  return [{ title: "React Router Playground" }];
}

/**
 * Loads the translations again when the locale changes. With `ssr: false`, React Router keeps the root's data on a
 * navigation, so switching locale in the header would keep the previous locale's names.
 */
export function shouldRevalidate({ currentParams, nextParams, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) {
  return resolveLocaleAndSlug(currentParams["*"]).locale !== resolveLocaleAndSlug(nextParams["*"]).locale || defaultShouldRevalidate;
}

/**
 * Reads the space's translations for the URL's locale. The header falls back to each locale's own name without them. A `loader`
 * would run in the build, for no locale.
 */
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const { locale } = resolveLocaleAndSlug(params["*"]);
  // The client has logged the failure.
  return { translations: await client.getTranslations(locale ?? SPACE_DEFAULT_LOCALE).catch(() => undefined) };
}

/** The HTML around every page. The build renders it once, for no page in particular, so nothing in it depends on the URL. */
export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** What index.html shows until the first page's content is there. */
export function HydrateFallback() {
  return <></>;
}

/** The header, with each locale named from the space's translations. */
export default function App({ loaderData }: Route.ComponentProps) {
  const { locale } = resolveLocaleAndSlug(useLocation().pathname);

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
                    {localeName(item, loaderData.translations)}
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

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
