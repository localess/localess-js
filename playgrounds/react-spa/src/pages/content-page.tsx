import { useParams } from "react-router";
import { LocalessDocument, useLocalessContent } from "@localess/react";

import type { LocalessContentData } from "../models/localess";
import { resolveLocaleAndSlug } from "../utils/route";

/** The page at a URL: a document's slug under a locale, or the missing page for a path outside every locale. */
export function ContentPage() {
  const { "*": path = "" } = useParams();
  const { locale, slug } = resolveLocaleAndSlug(path);
  if (!locale) return <NotFound message={`No page at "/${path}": every page is under a locale.`} />;
  return <ContentDocument locale={locale} slug={slug} />;
}

/** A document read from Localess in the browser, with its loading, missing and failed states. */
function ContentDocument({ locale, slug }: { locale: string; slug: string }) {
  const result = useLocalessContent<LocalessContentData>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
  switch (result.status) {
    case "loading":
      return null;
    case "ready":
      return <LocalessDocument document={result.content} />;
    case "not-found":
      return <NotFound message={`Content not found for slug "${slug}".`} />;
    case "error":
      // Anything else means Localess could not serve the page right now: an outage, a network error, a token problem.
      return (
        <section data-e2e="error" role="alert" className="text-center">
          <h1>Error</h1>
          <p>The content could not be loaded. Try again later.</p>
        </section>
      );
  }
}

function NotFound({ message }: { message: string }) {
  return (
    <section data-e2e="not-found" className="text-center">
      <h1>404</h1>
      <p>{message}</p>
    </section>
  );
}
