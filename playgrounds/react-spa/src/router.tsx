import { createBrowserRouter, redirect } from "react-router";

import { Layout, layoutLoader } from "./layout";
import { ContentError, contentLoader, ContentPage } from "./pages/content-page";
import { SPACE_DEFAULT_LOCALE } from "./utils/locales";
import { resolveLocaleAndSlug } from "./utils/route";

const localeOf = (url: URL) => resolveLocaleAndSlug(url.pathname).locale;

export const router = createBrowserRouter([
  {
    path: "/",
    loader: layoutLoader,
    // The router runs a parent's loader again only for a change of its own part of the URL, and the locale is in the child's.
    shouldRevalidate: ({ currentUrl, nextUrl }) => localeOf(currentUrl) !== localeOf(nextUrl),
    element: <Layout />,
    // Shown on the first load only, until the loaders are done. Later, the previous page stays until the next one is ready.
    hydrateFallbackElement: <></>,
    children: [
      // Every page is under a locale: `/` goes to the space's default one.
      { index: true, loader: () => redirect(`/${SPACE_DEFAULT_LOCALE}`) },
      // Every other path is a document's slug under a locale, which contentLoader reads from Localess.
      { path: "*", loader: contentLoader, element: <ContentPage />, errorElement: <ContentError /> },
    ],
  },
]);
