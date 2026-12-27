import { createFileRoute, notFound } from '@tanstack/react-router'
import { LocalessApiError, LocalessDocument } from '@localess/react'
import { client } from '@/shared/localess'
import type { LocalessContentData } from '@/shared/models/localess'
import { resolveLocaleAndSlug } from '@/shared/utils/route'

export const Route = createFileRoute('/_site/$')({
  // Reads the document at a URL: its slug under a locale. In SPA mode it runs in the browser only.
  loader: async ({ params }) => {
    const { locale, slug } = resolveLocaleAndSlug(params._splat)
    if (!locale) throw notFound() // Every page is under a locale.
    try {
      const document = await client.getContentBySlug<LocalessContentData>(slug, {
        locale,
        resolveLink: true,
        resolveReference: true,
        resolveAsset: true,
      })
      return { document }
    } catch (error) {
      if (error instanceof LocalessApiError && error.status === 404) throw notFound()
      throw error
    }
  },
  component: CatchAllPage,
  notFoundComponent: MissingPage,
  errorComponent: LoadError,
})

/** The page: its document, with the Visual Editor's live edits applied. */
function CatchAllPage() {
  const { document } = Route.useLoaderData()
  return <LocalessDocument document={document} />
}

function MissingPage() {
  return (
    <section data-e2e="not-found" className="text-center">
      <h1>404</h1>
      <p>There is no page here.</p>
    </section>
  )
}

/** Localess could not serve the page right now: an outage, a network error, a token problem. */
function LoadError() {
  return (
    <section data-e2e="error" role="alert" className="text-center">
      <h1>Error</h1>
      <p>The content could not be loaded. Try again later.</p>
    </section>
  )
}
