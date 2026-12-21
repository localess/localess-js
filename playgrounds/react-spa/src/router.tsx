import { createBrowserRouter, Navigate } from "react-router";

import { Layout } from "./layout";
import { ContentPage } from "./pages/content-page";
import { SPACE_DEFAULT_LOCALE } from "./utils/locales";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      // Every page is under a locale: `/` goes to the space's default one.
      { index: true, element: <Navigate to={`/${SPACE_DEFAULT_LOCALE}`} replace /> },
      // Every other path is a document's slug under a locale, which ContentPage reads from Localess.
      { path: "*", element: <ContentPage /> },
    ],
  },
]);
