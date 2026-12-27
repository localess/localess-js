import { isRouteErrorResponse } from "react-router";
import { LocalessApiError, LocalessDocument } from "@localess/react";
import { client } from "~/shared/localess";
import type { LocalessContentData } from "~/shared/models/localess";
import { resolveLocaleAndSlug } from "~/shared/utils/route";
import type { Route } from "./+types/catch-all";

/** Reads the document at a URL: its slug under a locale. It runs in the browser: SPA mode allows no `loader` here. */
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const { locale, slug } = resolveLocaleAndSlug(params["*"]);
  if (!locale) throw new Response("Not Found", { status: 404 }); // Every page is under a locale.
  const document = await client.getContentBySlug<LocalessContentData>(slug, {
    locale,
    resolveLink: true,
    resolveReference: true,
    resolveAsset: true,
  });
  return { document };
}

/** The page: its document, with the Visual Editor's live edits applied. */
export default function CatchAllPage({ loaderData }: Route.ComponentProps) {
  return <LocalessDocument document={loaderData.document} />;
}

/** What the router shows instead when `clientLoader` throws: the missing page, or a message when Localess could not serve it. */
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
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
