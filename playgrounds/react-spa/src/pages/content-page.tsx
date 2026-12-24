import { isRouteErrorResponse, type LoaderFunctionArgs, useLoaderData, useRouteError } from "react-router";
import { LocalessApiError, LocalessDocument } from "@localess/react";

import { client } from "../localess";
import type { LocalessContentData } from "../models/localess";
import { resolveLocaleAndSlug } from "../utils/route";

/** Reads the document at a URL: its slug under a locale. The router runs it before it shows the page, on every navigation. */
export function contentLoader({ params }: LoaderFunctionArgs) {
  const { locale, slug } = resolveLocaleAndSlug(params["*"]);
  if (!locale) throw new Response("Not Found", { status: 404 }); // Every page is under a locale.
  return client.getContentBySlug<LocalessContentData>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
}

/** The page: its document, with the Visual Editor's live edits applied. */
export function ContentPage() {
  return <LocalessDocument document={useLoaderData<typeof contentLoader>()} />;
}

/** What the router shows instead when `contentLoader` throws: the missing page, or a message when Localess could not serve it. */
export function ContentError() {
  const error = useRouteError();
  if ((error instanceof LocalessApiError || isRouteErrorResponse(error)) && error.status === 404) {
    return (
      <section data-e2e="not-found" className="text-center">
        <h1>404</h1>
        <p>There is no page here.</p>
      </section>
    );
  }
  // Anything else means Localess could not serve the page right now: an outage, a network error, a token problem.
  return (
    <section data-e2e="error" role="alert" className="text-center">
      <h1>Error</h1>
      <p>The content could not be loaded. Try again later.</p>
    </section>
  );
}
